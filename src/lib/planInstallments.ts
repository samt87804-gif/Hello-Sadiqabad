export function splitMonthlyInstallmentAmounts(balancePkr: number, installmentCount: number): number[] {
  if (!Number.isFinite(balancePkr) || balancePkr <= 0) {
    throw new Error('Outstanding balance must be greater than zero.');
  }
  if (!Number.isInteger(installmentCount) || installmentCount < 2 || installmentCount > 12) {
    throw new Error('Choose between 2 and 12 monthly installments.');
  }

  const totalCents = Math.round(balancePkr * 100);
  if (totalCents < installmentCount) {
    throw new Error('Outstanding balance is too small to split into positive monthly installments.');
  }

  const baseCents = Math.floor(totalCents / installmentCount);
  return Array.from({ length: installmentCount }, (_, index) => {
    const cents = index === installmentCount - 1
      ? totalCents - baseCents * (installmentCount - 1)
      : baseCents;
    return cents / 100;
  });
}
