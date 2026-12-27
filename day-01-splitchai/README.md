# SplitChai — Hostel Expense Splitter

A single-page, mobile-first hostel expense splitter with zero backend. All data is stored locally in `localStorage`.

## Features

- **Roommates**: Add or remove roommates with an optional UPI ID.
- **Expenses**: Log expenses in `₹`, pick who paid, and select who to split between (defaults to all). View live expense history and delete entries.
- **Smart Settlement**: Computes the minimum number of transfers needed to settle up using paise-exact math.
- **UPI & WhatsApp**: Each settlement row includes a `upi://pay` **Pay via UPI** deep link and **Copy Link** button, plus a **Copy WhatsApp Summary** button for group chats.
- **Demo Controls**: Load realistic sample hostel splits with one click or reset all data with confirmation.

**Live Demo:** https://splitchai-psi.vercel.app/
