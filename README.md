# Cohesive Production-Grade Express Service

A highly optimized Task Management RESTful API engineered with security, validation, and performance caching layers.

## Features Flow Proof (Integration Layering)
Every CRUD action processes sequentially through:
1. **Security**: Helmet headers and Rate Limiter analysis.
2. **Authentication**: Validation of strict Authorization Bearer JWT.
3. **Validation**: JSON payload analysis handled explicitly via Joi.
4. **Caching Layer**: Invalidation/Read optimization handling via Redis.
5. **Persistence Layer**: Structured storage via Indexed Mongoose/MongoDB schemas.

## Getting Started
1. Run `npm install`
2. Create your local `.env` file based on `.env.example`
3. Run tests via `npm test`