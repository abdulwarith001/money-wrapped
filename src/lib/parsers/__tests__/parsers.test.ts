import { describe, expect, it } from 'vitest';
import { buildCashflowQuizOptions } from '../../../components/slides/IntroFlowSlides';
import { computeWrappedAnalytics } from '../../analytics/engine';
import { parseCsvText } from '../spreadsheetParser';

describe('OPay, Kuda & Universal Statement Parsers', () => {
  it('parses an OPay statement CSV and computes accurate analytics', () => {
    const opayCsv = [
      'OPay Digital Services Limited',
      'Account Name: Adebayo Ogunleye',
      'Currency: NGN',
      '',
      'Trans. Time,Value Date,Description,Debit/Credit,Balance,Channel,Transaction Reference',
      '2025 Jan 05 09:15:00,2025 Jan 05,Transfer from ACME PAYROLL,"+₦450,000.00","₦450,000.00",E-Channel,OP1001',
      '2025 Jan 05 14:20:00,2025 Jan 05,Transfer to CHOWDECK FOODS,"-₦18,500.00","₦431,500.00",Mobile,OP1002',
      '2025 Jan 06 23:10:00,2025 Jan 06,MTN Mobile Data Bundle,"-₦3,500.00","₦428,000.00",Mobile,OP1003',
      '2025 Jan 06 23:11:00,2025 Jan 06,Electronic Money Transfer Levy,-₦50.00,"₦427,950.00",System,OP1004',
      '2025 Jan 12 18:00:00,2025 Jan 12,Auto-save to OWealth,"-₦100,000.00","₦327,950.00",OWealth,OP1005',
    ].join('\n');

    const res = parseCsvText(opayCsv, 'opay_jan_2025.csv');
    expect(res.status).toBe('success');
    if (res.status !== 'success') return;

    expect(res.statement.bank.id).toBe('opay');
    expect(res.statement.currency).toBe('NGN');
    expect(res.statement.accountName).toBe('Adebayo Ogunleye');
    expect(res.statement.transactions).toHaveLength(5);

    const analytics = computeWrappedAnalytics(res.statement);
    expect(analytics.totalInflow).toBe(450000);
    expect(analytics.totalOutflow).toBe(122050);
    expect(analytics.netFlow).toBe(327950);
    expect(analytics.smallLeaks.bankChargesTotal).toBe(50);
    expect(analytics.smallLeaks.airtimeDataTotal).toBe(3500);
    expect(analytics.streaks.longestNoSpendStreak).toBe(5);
    expect(analytics.timeOfDay.hasTimeData).toBe(true);
    expect(analytics.timeOfDay.nightOwlCount).toBe(2);
    expect(analytics.archetype.id).toBe('vault-architect');
  });

  it('parses a Kuda Bank CSV and filters out self-transfers from Top Circle', () => {
    const kudaCsv = [
      'Kuda Microfinance Bank Statement',
      'Account Name: Tunde Bakare',
      'Date/Time,Money In,Money Out,Category,To / From,Description,Balance',
      '02/02/25 10:00:00,250000.00,,Inward Transfer,Tech Studio Ltd,February Salary,250000.00',
      '02/02/25 12:00:00,,100000.00,Outward Transfer,Tunde Bakare,transfer to self,150000.00',
      '02/02/25 13:45:00,,12500.00,Outward Transfer,Bolt Ride,Bolt trip Lekki,137500.00',
      '04/02/25 19:30:00,,45000.00,Outward Transfer,Shoprite Mall,Groceries POS,92500.00',
    ].join('\n');

    const res = parseCsvText(kudaCsv, 'kuda_feb_2025.csv');
    expect(res.status).toBe('success');
    if (res.status !== 'success') return;

    expect(res.statement.bank.id).toBe('kuda');
    const analytics = computeWrappedAnalytics(res.statement);
    expect(analytics.selfTransfers.count).toBe(1);
    expect(analytics.selfTransfers.total).toBe(100000);
    // Top recipient should spotlight external merchant Shoprite Mall, not Tunde Bakare
    expect(analytics.topRecipients[0]?.name).toBe('Shoprite Mall');
  });

  it('parses a GTBank CSV with metadata preamble and date-only rows (no timestamps)', () => {
    const gtbCsv = [
      'Guaranty Trust Bank Plc',
      'Statement of Account',
      'Currency: NGN',
      '',
      'Trans Date,Value Date,Reference,Debits,Credits,Balance,Remarks',
      '10-Jan-2026,10-Jan-2026,REF01,,"300,000.00","300,000.00",SALARY CREDIT',
      '12-Jan-2026,12-Jan-2026,REF02,"95,000.00",,"205,000.00",CHICKEN REPUBLIC RESTAURANT',
      '15-Jan-2026,15-Jan-2026,REF03,"160,000.00",,"45,000.00",CHOWDECK FOOD DELIVERY',
    ].join('\n');

    const res = parseCsvText(gtbCsv, 'gtbank_statement.csv');
    expect(res.status).toBe('success');
    if (res.status !== 'success') return;

    expect(res.statement.bank.id).toBe('gtbank');
    const analytics = computeWrappedAnalytics(res.statement);
    expect(analytics.timeOfDay.hasTimeData).toBe(false);
    expect(analytics.timeOfDay.peakHour).toBeNull();
    expect(analytics.archetype.id).toBe('soft-life-connoisseur');
  });

  it('parses an international USD statement and scales quiz brackets cleanly for small balances', () => {
    const usdCsv = [
      'Statement Currency: USD',
      'Date,Description,Amount',
      '2026-01-03 10:00:00,Freelance Payout,+420.00',
      '2026-01-04 23:30:00,Late Night Uber Ride,-45.00',
      '2026-01-06 01:15:00,Midnight Pizza Order,-38.00',
      '2026-01-09 22:45:00,Transfer to Alex,-290.00',
    ].join('\n');

    const res = parseCsvText(usdCsv, 'chase_jan_2026.csv');
    expect(res.status).toBe('success');
    if (res.status !== 'success') return;

    expect(res.statement.currency).toBe('USD');
    expect(res.statement.currencySymbol).toBe('$');
    const analytics = computeWrappedAnalytics(res.statement);
    expect(analytics.archetype.id).toBe('midnight-mover');

    // Verify quiz bracket invariant across wildly different currencies and magnitudes
    const testMagnitudes: [number, string][] = [
      [420, '$'],
      [2800, '£'],
      [50000, '₦'],
      [10776309, '₦'],
      [250000000, '₦'],
    ];

    for (const [amount, symbol] of testMagnitudes) {
      const opts = buildCashflowQuizOptions(amount, symbol);
      expect(opts).toHaveLength(4);
      expect(opts.filter((o) => o.isCorrect)).toHaveLength(1);
      expect(new Set(opts.map((o) => o.text)).size).toBe(4);
    }
  });

  it('assigns The Generous Plug and The Balanced Operator for distinct spending profiles', () => {
    const plugCsv = [
      'Date,Description,Money In,Money Out',
      '2026-03-01,Salary,500000,',
      '2026-03-02,Transfer to Emeka Obi,,200000',
      '2026-03-10,Transfer to Chidi Eze,,220000',
    ].join('\n');
    const plugRes = parseCsvText(plugCsv, 'plug.csv');
    expect(plugRes.status).toBe('success');
    if (plugRes.status === 'success') {
      expect(computeWrappedAnalytics(plugRes.statement).archetype.id).toBe('the-plug');
    }

    const balancedCsv = [
      'Date,Description,Money In,Money Out',
      '2026-04-01,Salary,400000,',
      '2026-04-03,EKEDC Electricity Bill,,90000',
      '2026-04-12,Bolt Ride Fuel,,90000',
      '2026-04-20,POS Mall Shopping,,90000',
      '2026-04-26,Netflix Subscription,,90000',
    ].join('\n');
    const balRes = parseCsvText(balancedCsv, 'balanced.csv');
    expect(balRes.status).toBe('success');
    if (balRes.status === 'success') {
      expect(computeWrappedAnalytics(balRes.statement).archetype.id).toBe('balanced-operator');
    }
  });

  it('never misclassifies a bank based on transfer narrations mentioning another bank', () => {
    const gtbWithOpayTransfers = [
      'Guaranty Trust Bank Plc',
      'Statement of Account',
      'Trans Date,Remarks,Debit,Credit,Balance',
      '10-Jan-2026,Transfer to OPay Digital Services Limited,25000,,100000',
      '11-Jan-2026,Transfer from Kuda Microfinance Bank,,50000,150000',
    ].join('\n');

    const res = parseCsvText(gtbWithOpayTransfers, 'statement.csv');
    expect(res.status).toBe('success');
    if (res.status === 'success') {
      expect(res.statement.bank.id).toBe('gtbank');
    }

    const genericWithOpayTransfer = [
      'Date,Description,Debit,Credit,Balance',
      '2026-01-10,Transfer to OPay Digital Services,10000,,90000',
      '2026-01-11,Received from Kuda Bank,,20000,110000',
    ].join('\n');

    const genRes = parseCsvText(genericWithOpayTransfer, 'my_account.csv');
    expect(genRes.status).toBe('success');
    if (genRes.status === 'success') {
      expect(genRes.statement.bank.id).toBe('generic');
    }
  });

  it('requests manual column mapping instead of silently guessing on unknown headers', () => {
    const weirdCsv = [
      'ColA,ColB,ColC,ColD',
      '2025-01-01,Coffee Shop,4500,90000',
    ].join('\n');

    const res = parseCsvText(weirdCsv, 'mystery_bank.csv');
    expect(res.status).toBe('needs_mapping');
  });
});
