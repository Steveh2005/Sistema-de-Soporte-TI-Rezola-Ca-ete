export class InventarioError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: 400 | 404 | 409 | 422,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}
