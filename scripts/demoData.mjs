// Sample record for the demo account. Dates are relative to today so it never looks stale.
export function demoRecord(now = new Date()) {
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10)
  const ago = (n) => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n))
  const tx = (n, category, amount, description, account = 'UPI', type = 'Expense') => ({ id: `demo-t${n}-${amount}`, date: ago(n), type, category, amount, description, account })
  const names = [['Food', '🍔', 2500], ['Travel', '🚌', 1200], ['Shopping', '🛍️', 1500], ['Bills', '🧾', 2000], ['Entertainment', '🎬', 800], ['Others', '🏷️']]
  const transactions = []
  for (const m of [0, 30, 60]) {
    transactions.push(tx(m + 1, 'Others', 12000, 'Monthly allowance', 'Bank', 'Income'), tx(m, 'Food', 120, 'Canteen lunch'), tx(m + 2, 'Travel', 60, 'Bus pass top-up'),
      tx(m + 4, 'Food', 340, 'Dinner with friends'), tx(m + 7, 'Shopping', 799, 'T-shirt', 'Card'), tx(m + 11, 'Entertainment', 250, 'Movie ticket'), tx(m + 15, 'Bills', 299, 'Mobile recharge'))
  }
  const goal = (id, name, saved, target, emoji) => ({ id, name, saved, target, emoji })
  return {
    budget: 8000, settings: { currency: 'INR', budgetCycle: 'monthly', onboarded: true },
    categories: names.map(([name, emoji]) => ({ name, emoji })),
    catBudgets: Object.fromEntries(names.filter((c) => c[2]).map(([n, , l]) => [n, l])),
    transactions,
    goals: [goal('demo-g1', 'New laptop', 18000, 55000, '💻'), goal('demo-g2', 'Goa trip', 4500, 9000, '🏖️')],
    pools: [goal('demo-p1', 'Flat party', 1800, 3000, '🤝')],
    bills: [{ id: 'demo-b1', name: 'Hostel Wi-Fi', amount: 400, day: 5, auto: false }, { id: 'demo-b2', name: 'Music plan', amount: 119, day: 18, auto: false }],
    recurring: [{ id: 'demo-r1', type: 'Income', category: 'Others', amount: 12000, description: 'Monthly allowance', account: 'Bank', freq: 'monthly', day: 1, next: iso(new Date(now.getFullYear(), now.getMonth() + 1, 1)) }],
    people: ['You', 'Aman', 'Priya', 'Rahul'],
    splits: [
      { id: 'demo-s1', date: ago(3), name: 'Pizza night', total: 900, paidBy: 'You', shares: { You: 300, Aman: 300, Priya: 300 }, paid: {} },
      { id: 'demo-s2', date: ago(9), name: 'Cab to airport', total: 600, paidBy: 'Rahul', shares: { You: 300, Rahul: 300 }, paid: {} },
    ],
  }
}
