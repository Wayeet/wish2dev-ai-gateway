export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }

  static badRequest(message: string, details?: unknown) {
    return new HttpError(400, message, details);
  }
  static unauthorized(message = 'Nicht angemeldet') {
    return new HttpError(401, message);
  }
  static forbidden(message = 'Keine Berechtigung für diese Funktion') {
    return new HttpError(403, message);
  }
  static notFound(message = 'Nicht gefunden') {
    return new HttpError(404, message);
  }
  static conflict(message: string) {
    return new HttpError(409, message);
  }
  static badGateway(message: string, details?: unknown) {
    return new HttpError(502, message, details);
  }
}
