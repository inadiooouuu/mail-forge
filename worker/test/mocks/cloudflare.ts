export class EmailMessage {
  constructor(
    public from: string,
    public to: string,
    public raw: string
  ) {}
}

export class DurableObject {
  constructor(
    public ctx: unknown,
    public env: unknown
  ) {}
}
