/**
 * Base class for business rule violations. The presentation layer maps each subclass
 * to an HTTP status code, so the domain never depends on HTTP.
 */
export abstract class DomainError extends Error {
  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}
