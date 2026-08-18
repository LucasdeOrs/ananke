import { Recommendation } from '../domain/recommendation/recommendation.model';

// Marker wrapper a capability returns when it has recommendations to surface.
// ResponseInterceptor recognizes this type and lifts `recommendations` to the
// top level of the envelope, matching docs/API-specification.md's Standard
// Success Response ({ success, data, recommendations, warnings }) — sibling
// to `data`, not nested inside it. Endpoints that don't produce
// recommendations return their result directly and are unaffected.
export class WithRecommendations<T> {
  constructor(
    public readonly data: T,
    public readonly recommendations: Recommendation[],
  ) {}
}
