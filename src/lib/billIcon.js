/** Picks a Phosphor icon class for a bill from its name (falls back to a receipt). */
const RULES = [
  [/spotify|music|gaana|wynk/i, 'ph-music-notes'],
  [/netflix|prime|hotstar|youtube|disney|tv|cable/i, 'ph-television-simple'],
  [/electric|power|current/i, 'ph-lightning'],
  [/wi-?fi|internet|broadband|fibre|fiber/i, 'ph-wifi-high'],
  [/rent|room|hostel|pg|mess/i, 'ph-house-line'],
  [/phone|mobile|recharge|jio|airtel|sim/i, 'ph-device-mobile'],
  [/water/i, 'ph-drop'],
  [/gas|lpg/i, 'ph-flame'],
  [/gym|fitness/i, 'ph-barbell'],
  [/insur/i, 'ph-shield-check'],
  [/fee|tuition|college|course|school/i, 'ph-graduation-cap'],
  [/card|emi|loan/i, 'ph-credit-card'],
]
export const billIcon = (name) => (RULES.find(([re]) => re.test(String(name))) || [0, 'ph-receipt'])[1]
export const monthsText = (n) => `${n} month${n === 1 ? '' : 's'}`
