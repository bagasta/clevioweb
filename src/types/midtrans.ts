export interface MidtransNotification {
  order_id: string;
  transaction_id: string;
  transaction_status: string;
  gross_amount: string;
  status_code: string;
  signature_key: string;
  transaction_time?: string;
  status_message?: string;
  settlement_time?: string;
  payment_type?: string;
  merchant_id?: string;
  fraud_status?: string;
  currency?: string;
}

export interface MidtransTransactionItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export type PlanCode = "PRO_M" | "PRO_Y";
