import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../../infrastructure/database/database.service';
import { TransactionManagerPort } from '../../application/ports/transaction-manager.port';

@Injectable()
export class DatabaseTransactionManager extends TransactionManagerPort {
  constructor(private readonly database: DatabaseService) {
    super();
  }

  execute<T>(operation: () => Promise<T>): Promise<T> {
    return this.database.transaction(() => operation());
  }
}
