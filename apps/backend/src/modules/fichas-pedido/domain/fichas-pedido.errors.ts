export class FichaPedidoError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: 400 | 404 | 409 | 422,
  ) {
    super(message);
  }
}
