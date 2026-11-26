/** Error de negocio con código HTTP asociado. */
export class ErrorNegocio extends Error {
  constructor(
    public readonly status: number,
    public readonly codigo: string,
    message: string,
    public readonly detalles?: unknown,
  ) {
    super(message);
    this.name = "ErrorNegocio";
  }
}
