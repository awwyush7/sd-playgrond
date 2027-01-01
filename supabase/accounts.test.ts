import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, test } from 'vitest'

// Runs the migration on a real Postgres (compiled to WebAssembly) and then acts as different users.
// The parts that Supabase provides, such as auth.uid() and the two roles, are recreated here.
const ANA = '00000000-0000-0000-0000-00000000000a'
const BEN = '00000000-0000-0000-0000-00000000000b'

const db = new PGlite()

async function as<T = Record<string, unknown>>(user: string | null, sql: string): Promise<T[]> {
  return db.transaction(async tx => {
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}; set local request.jwt.claim.sub = '${user ?? ''}';`)
    return (await tx.query<T>(sql)).rows
  })
}

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `)
  await db.exec(readFileSync(new URL('./migrations/0001_accounts.sql', import.meta.url), 'utf8'))
})

beforeEach(async () => {
  await db.exec(`delete from auth.users; insert into auth.users values ('${ANA}'), ('${BEN}');`)
  await as(ANA, `insert into progress (drill_id, tries, solved) values ('still-down', 3, true)`)
  await as(ANA, `insert into systems (name, data, saved_at) values ('Mine', 'abc', now())`)
})

describe('accounts database', () => {
  test('users see and change their own rows', async () => {
    await as(ANA, `update progress set tries = 4`)
    expect(await as(ANA, `select drill_id, tries from progress`)).toEqual([{ drill_id: 'still-down', tries: 4 }])
    await as(ANA, `delete from systems`)
    expect(await as(ANA, `select * from systems`)).toEqual([])
  })

  test.each(['progress', 'systems'])('another user cannot read, change or delete %s', async table => {
    expect(await as(BEN, `select * from ${table}`)).toEqual([])
    await as(BEN, `update ${table} set user_id = user_id`)
    await as(BEN, `delete from ${table}`)
    expect(await as(ANA, `select * from ${table}`)).toHaveLength(1)
  })

  test('a user cannot write rows for someone else, or give rows away', async () => {
    await expect(as(BEN, `insert into progress (user_id, drill_id) values ('${ANA}', 'x')`)).rejects.toThrow(/row-level security/)
    await expect(as(ANA, `update systems set user_id = '${BEN}'`)).rejects.toThrow(/row-level security/)
  })

  test.each(['select * from progress', 'select * from systems', `insert into systems (name, data, saved_at) values ('x', '', now())`, 'select delete_account()'])(
    'someone who is not signed in cannot run: %s', async sql => {
      await expect(as(null, sql)).rejects.toThrow(/permission denied/)
    })

  test('deleting an account removes that user and nothing else', async () => {
    await as(BEN, `insert into progress (drill_id) values ('slow-orders')`)
    await as(ANA, `select delete_account()`)
    expect((await db.query(`select id from auth.users`)).rows).toEqual([{ id: BEN }])
    expect((await db.query(`select user_id from progress`)).rows).toEqual([{ user_id: BEN }])
    expect((await db.query(`select * from systems`)).rows).toEqual([])
  })

  // This is the statement that the API runs for the app's upserts. The owner is filled in by the database.
  test('saving a row again replaces it', async () => {
    const save = (tries: number) => as(ANA, `insert into progress (drill_id, tries) values ('still-down', ${tries})
      on conflict (user_id, drill_id) do update set drill_id = excluded.drill_id, tries = excluded.tries`)
    await save(5)
    await save(6)
    expect(await as(ANA, `select tries from progress`)).toEqual([{ tries: 6 }])
  })

  test('the size of one account is limited', async () => {
    await expect(as(ANA, `insert into systems (name, data, saved_at) select 'n' || i, '', now() from generate_series(1, 200) i`)).rejects.toThrow(/at most 200/)
    await as(ANA, `insert into systems (name, data, saved_at) select 'n' || i, '', now() from generate_series(1, 199) i`)
    await expect(as(ANA, `insert into systems (name, data, saved_at) values ('big', repeat('x', 100001), now())`)).rejects.toThrow(/check constraint/)
    await expect(as(BEN, `insert into systems (name, data, saved_at) values ('wide', repeat('é', 50001), now())`)).rejects.toThrow(/check constraint/)
  })
})
