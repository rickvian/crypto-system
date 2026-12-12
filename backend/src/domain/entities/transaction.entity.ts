export enum TransactionType {
  TOPUP = 'TOPUP',
  TRANSFER = 'TRANSFER',
}

/**
 * One ledger row. A TOPUP has no sender (fromUserId is null); a TRANSFER always has a sender
 * that differs from the recipient. The database enforces both rules with a CHECK constraint.
 */
export interface Transaction {
  id: string;
  type: TransactionType;
  amount: string;
  fromUserId: string | null;
  toUserId: string;
  createdAt: Date;
}
