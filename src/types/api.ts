export interface PaymentRequestBody {
  amount: number;
  mobilePhone: string;
  callbackUrl?: string;
}

export interface DepositRequestBody {
  amount: number;
  mobilePhone: string;
  withdrawCharge?: number;
  reason?: string;
  sid?: string;
}

export interface StatusRequestBody {
  requestTransactionId?: string;
  transactionId?: string;
}
