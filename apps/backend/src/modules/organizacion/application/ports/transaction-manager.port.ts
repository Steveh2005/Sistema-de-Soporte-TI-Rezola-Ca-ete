export abstract class TransactionManagerPort {
  abstract execute<T>(operation: () => Promise<T>): Promise<T>;
}
