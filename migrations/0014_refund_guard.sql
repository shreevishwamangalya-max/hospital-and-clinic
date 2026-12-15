CREATE UNIQUE INDEX refund_one_unresolved ON payment_refunds(invoice_id) WHERE state IN ('pending','review');
