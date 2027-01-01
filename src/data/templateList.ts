export interface Template {
  id: string
  name: string
  description: string
  badge: string
}

export const TEMPLATES: Template[] = [
  {
    id: 'three-tier',
    name: '3-Tier Web App',
    description: 'Client, gateway, service and database',
    badge: 'Beginner',
  },
  {
    id: 'load-balanced',
    name: 'Load Balanced + Cache',
    description: 'Two services that share a Redis cache and Postgres',
    badge: 'Intermediate',
  },
  {
    id: 'microservices',
    name: 'Microservices',
    description: 'Two independent services with separate databases',
    badge: 'Advanced',
  },
  {
    id: 'db-overload',
    name: 'DB Overload',
    description: 'Too many requests for a small connection pool, so the queue keeps growing',
    badge: 'Scenario',
  },
  {
    id: 'cache-effect',
    name: 'Cache Effect',
    description: 'Same load with a cache in front, and the DB queue stays near zero',
    badge: 'Scenario',
  },
]
