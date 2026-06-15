# Decide For Me — Real-Time Multiplayer Decision Application

A full-stack, real-time multiplayer polling and group decision-making web application. This project is built to eliminate group indecision by allowing a host to create a custom room, share a unique link, track live voter percentages, and automatically spin a customized roulette wheel to break ties.

---

## Key Features

- **Real-Time Live Voting:** As users cast votes, horizontal background progress bars dynamically fill across everyone's screens instantly using WebSockets (similar to a Twitter/X poll).
- **Live Attendance Counter:** An active status badge tracking and displaying the exact number of connected users currently in the room.
- **Interactive Emoji Reaction Streams:** Waiting voters can press reaction buttons (🎉, 😂, 🔥, 👀, ☠️) to trigger floating, rotating canvas emoji particle animations across everyone's screens.
- **Host Nudge System:** Voters can send a real-time chime notification that triggers an audio ping directly on the host's device to prompt them to close the poll.
- **Smart Tie-Breaker Roulette Canvas:** If a poll ends in a draw, the application extracts the tied options into a perfectly aligned canvas roulette wheel to randomly select the winner.
- **Intelligent Presets:** A one-click dice generation tool on the homepage to auto-populate funny pre-made titles and choices if the creator wants a quick setup.

---

## Tech Stack

- **Frontend:** React (Vite environment), Tailwind CSS/Inline UI layouts, Lucide React (Icons), `react-custom-roulette` (HTML5 Canvas Wheel Engine)
- **Backend:** Node.js, Express.js framework
- **Real-Time Communication:** Socket.io (WebSockets)

---

## Getting Started

### Prerequisites
Ensure you have [Node.js](https://nodejs.org/) installed on your local development machine.

## Installation & Run

1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/decide-for-me.git
cd decide-for-me
```

2. Install dependencies

```bash
npm install
```

3. Start the application

```bash
npm run dev
```

4. Open in browser

```text
http://localhost:5173
```

## Project Structure

```plaintext
DECIDE-FOR-ME/
│
├── client/                 # React Frontend
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── components/
│   ├── public/
│   └── package.json
│
├── server/                 # Node.js & Express Backend
│   ├── index.js
│   └── package.json
│
├── package.json            # Root project configuration
├── README.md               # Project documentation
└── .gitignore
```
