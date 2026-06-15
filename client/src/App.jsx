import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { Sparkles, Trophy, Lock, Copy, Check, Users, ShieldAlert, Dices, Moon, Sun } from 'lucide-react';
import { Wheel } from 'react-custom-roulette';

const socket = io('http://localhost:3001');

const getUserId = () => {
  let id = localStorage.getItem('voter_id');
  if (!id) {
    id = 'user_' + Math.random().toString(36).substring(2, 11);
    localStorage.setItem('voter_id', id);
  }
  return id;
};

// Array of funny presets for the uninspired host
const FUNNY_PRESETS = [
  { title: "Tonight's Culinary Dilemma", options: ["Pizza (Safe choice)", "Burgers (Juicy)", "Tacos (Messy but great)", "Salad (Sad choices)"] },
  { title: "What movie genre are we suffering through?", options: ["Horror that ruins sleep", "Comfort movie for 50th time", "Action with zero plot", "Oscar bait drama"] },
  { title: "Who is doing the dishes?", options: ["Me (Unfortunately)", "You (Fairly)", "Leave them till tomorrow", "Play rock-paper-scissors"] }
];

const OPTION_COLORS = ['#7c3aed', '#2563eb', '#f97316', '#ec4899', '#14b8a6', '#0ea5e9'];

export default function App() {
  const [roomId, setRoomId] = useState('');
  const [roomTitle, setRoomTitle] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [roomData, setRoomData] = useState(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    const storedTheme = localStorage.getItem('theme');
    return storedTheme ? storedTheme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Anti-boredom state management systems
  const [reactions, setReactions] = useState([]);
  const [pingDisabled, setPingDisabled] = useState(false);

  // Wheel animation states
  const [mustSpin, setMustSpin] = useState(false);
  const [prizeNumber, setPrizeNumber] = useState(0);

  useEffect(() => {
    const hashId = window.location.hash.replace('#', '');
    if (hashId) {
      setRoomId(hashId);
      socket.emit('join-room', hashId, (res) => {
        if (res.success) setRoomData(res.roomData);
      });
    }

    socket.on('room-updated', (updatedData) => {
      setRoomData(prev => ({ ...prev, ...updatedData }));
    });

    // Handle real-time floating reactions
    socket.on('incoming-reaction', (newReaction) => {
      const incomingEmoji = typeof newReaction === 'string' ? newReaction : newReaction.emoji;
      createBurstEmojis(incomingEmoji);
    });

    // Handle incoming host nudge doorbell buzzers
    socket.on('host-nudged', () => {
      try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5 high tone chime notes
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.15);
      } catch (e) {
        console.log("Audio contextual block bypassed by active client.");
      }
    });

    return () => {
      socket.off('room-updated');
      socket.off('incoming-reaction');
      socket.off('host-nudged');
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const toggleTheme = () => setDarkMode((prev) => !prev);

  const handleAddOption = () => setOptions([...options, '']);

  // Randomize preset injector utility
  const handleRandomizePreset = () => {
    const randomPreset = FUNNY_PRESETS[Math.floor(Math.random() * FUNNY_PRESETS.length)];
    setRoomTitle(randomPreset.title);
    setOptions(randomPreset.options);
  };

  const handleCreateRoom = (e) => {
    e.preventDefault();
    const cleanOptions = options.filter(opt => opt.trim() !== '');
    if (!roomTitle || cleanOptions.length < 2) return alert("Fill out a title and 2 choices!");

    socket.emit('create-room', { title: roomTitle, options: cleanOptions }, (res) => {
      window.location.hash = res.roomId;
      setRoomId(res.roomId);
      socket.emit('join-room', res.roomId, (joinRes) => {
        if (joinRes.success) setRoomData(joinRes.roomData);
      });
    });
  };

  const submitVote = (option) => {
    if (hasVoted || roomData?.locked) return;
    socket.emit('cast-vote', { roomId, option, userId: getUserId() });
    setHasVoted(true);
  };

  const createBurstEmojis = (emoji) => {
    const burstItems = Array.from({ length: 10 }, (_, index) => {
      return {
        id: `${emoji}-${Date.now()}-${index}`,
        emoji,
        left: Math.random() * 70 + 10,
        size: Math.floor(Math.random() * 18) + 28,
        delay: `${(Math.random() * 0.35).toFixed(2)}s`,
        rotate: Math.floor(Math.random() * 60) - 30
      };
    });

    setReactions((prev) => [...prev, ...burstItems]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((item) => !burstItems.some((burst) => burst.id === item.id)));
    }, 2600);
  };

  const emitEmojiReaction = (emoji) => {
    socket.emit('send-reaction', { roomId, emoji });
    createBurstEmojis(emoji);
  };

  const triggerNudgePinger = () => {
    if (pingDisabled) return;
    socket.emit('ping-host', roomId);
    setPingDisabled(true);
    setTimeout(() => setPingDisabled(false), 8000); // 8-second throttle
  };

  const handleLockPoll = () => {
    socket.emit('lock-poll', roomId);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getWinners = () => {
    if (!roomData) return [];
    const maxVotes = Math.max(...Object.values(roomData.votes));
    if (maxVotes === 0) return [];
    return Object.keys(roomData.votes).filter(key => roomData.votes[key] === maxVotes);
  };

  const winners = getWinners();

  // Helper logic to compute live percentage display fills
  const totalVotesCast = roomData ? Object.values(roomData.votes).reduce((a, b) => a + b, 0) : 0;

  // --- RENDERING ACTIVE VIEW SYSTEMS ---

  if (roomId && roomData) {
    return (
      <div style={styles.container}>
        <div style={styles.decorativeBlob1} />
        <div style={styles.decorativeBlob2} />
        {/* Floating Particle Container Nodes */}
        <div style={styles.reactionContainer}>
          {reactions.map((r) => (
            <span key={r.id} style={{
              ...styles.floatingEmoji,
              left: `${r.left}%`,
              fontSize: `${r.size}px`,
              animationDelay: r.delay,
              transform: `translateX(0) rotate(${r.rotate}deg)`
            }}>{r.emoji}</span>
          ))}
        </div>

        <div style={styles.card}>
          <div style={styles.roomGrid}>
            <div style={styles.leftPane}>
              <div style={styles.roomHeaderRow}>
                <div style={styles.liveBadge}>
                  <Users size={14} /> {roomData.activeUsersCount || 1} online right now
                </div>
                <div style={styles.headerButtonGroup}>
                  <button onClick={toggleTheme} style={styles.themeToggleBtn}>
                    {darkMode ? <Sun size={16} /> : <Moon size={16} />} {darkMode ? 'Light Mode' : 'Dark Mode'}
                  </button>
                  <button onClick={copyLink} style={styles.shareBtn}>
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    {copied ? "Copied Link!" : "Copy Share Link"}
                  </button>
                </div>
              </div>

              <div>
                <h2 style={styles.title}>{roomData.title}</h2>
                <p style={styles.subtitle}>Room Code: <strong style={{ color: '#6366f1' }}>{roomId}</strong></p>
              </div>

              <div style={styles.optionsList}>
                {roomData.options.map((option, index) => {
                  const count = roomData.votes[option] || 0;
                  const percent = totalVotesCast > 0 ? Math.round((count / totalVotesCast) * 100) : 0;
                  const isWinner = winners.includes(option) && roomData.locked;
                  const color = OPTION_COLORS[index % OPTION_COLORS.length];

                  return (
                    <button
                      key={option}
                      disabled={hasVoted || roomData.locked}
                      onClick={() => submitVote(option)}
                      style={{
                        ...styles.voteBtn,
                        border: isWinner ? `2px solid ${color}` : `1px solid ${color}33`,
                        position: 'relative',
                        overflow: 'hidden',
                        background: isWinner ? `linear-gradient(135deg, ${color}33, ${color}11)` : `linear-gradient(135deg, ${color}22, ${color}11)`
                      }}
                    >
                      <div style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        height: '100%',
                        width: `${percent}%`,
                        background: isWinner ? `linear-gradient(90deg, ${color}88, ${color})` : `linear-gradient(90deg, ${color}44, ${color}22)`,
                        zIndex: 1,
                        transition: 'width 0.4s cubic-bezier(0.4, 0, 0.2, 1)'
                      }} />

                      <span style={{ fontWeight: '500', zIndex: 2, position: 'relative', color: '#111827' }}>{option}</span>
                      <span style={{ ...styles.badge, zIndex: 2, position: 'relative', background: `${color}22`, color: `${color}` }}>{count} votes ({percent}%)</span>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'grid', gap: '14px' }}>
                <button onClick={handleLockPoll} style={styles.lockBtn}>
                  <Lock size={16} style={{ marginRight: '6px' }} /> End Poll & Decide
                </button>

                <button onClick={triggerNudgePinger} disabled={pingDisabled} style={styles.secondaryBtn}>
                  <ShieldAlert size={15} style={{ marginRight: '5px' }} />
                  {pingDisabled ? "Host Nudged! Wait..." : "Bored? Rush the Host Chime"}
                </button>
              </div>
            </div>

            <div style={styles.rightPane}>
              <div style={styles.panelCard}>
                {roomData.locked ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                    <h3 style={{ margin: 0, color: 'var(--text)' }}>Tie breaker wheel</h3>
                    <div style={styles.wheelContainer}>
                      <Wheel
                        mustStartSpinning={mustSpin}
                        prizeNumber={prizeNumber}
                        data={winners.map((option) => {
                          const optionIndex = roomData.options.indexOf(option);
                          const color = OPTION_COLORS[optionIndex % OPTION_COLORS.length];
                          return {
                            option: ' ',
                            style: {
                              backgroundColor: color,
                              textColor: 'transparent'
                            }
                          };
                        })}
                        outerBorderColor="#cbd5e1"
                        outerBorderWidth={4}
                        innerBorderColor="#ffffff"
                        innerRadius={20}
                        radiusLineColor="#ffffff"
                        radiusLineWidth={2}
                        fontSize={0}
                        textDistance={0}
                        perpendicularText={false}
                        onStopSpinning={() => setMustSpin(false)}
                      />
                    </div>
                    <button
                      onClick={() => {
                        const randomIdx = Math.floor(Math.random() * winners.length);
                        setPrizeNumber(randomIdx);
                        setMustSpin(true);
                      }}
                      disabled={mustSpin}
                      style={styles.primaryBtn}
                    >
                      {mustSpin ? "Choosing..." : "Spin the Wheel!"}
                    </button>

                    {!mustSpin && (
                      <h4 style={{ margin: '10px 0 0 0', color: '#15803d', fontSize: '16px' }}>
                        🎉 Final Choice: <strong>{winners[prizeNumber]}</strong>
                      </h4>
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <h3 style={{ margin: 0, color: 'var(--text)' }}>Live poll summary</h3>
                    <p style={{ margin: 0, color: 'var(--subtext)' }}>Votes are still open. Keep the poll running until you are ready to decide.</p>
                    <div style={{ display: 'grid', gap: '10px' }}>
                      {roomData.options.map((option) => {
                        const count = roomData.votes[option] || 0;
                        const percent = totalVotesCast > 0 ? Math.round((count / totalVotesCast) * 100) : 0;
                        return (
                          <div key={option} style={styles.summaryBar}>
                            <span>{option}</span>
                            <span>{percent}%</span>
                            <div style={{ ...styles.summaryTrack, width: `${percent}%` }} />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div style={styles.panelCard}>
                <div style={{ borderBottom: '1px solid var(--section-border)', paddingBottom: '12px', marginBottom: '16px' }}>
                  <h4 style={{ margin: 0, color: 'var(--text)' }}>Spam Reactions</h4>
                  <p style={{ margin: '8px 0 0 0', color: 'var(--subtext)', fontSize: '14px' }}>Tap an emoji and watch the screen celebrate.</p>
                </div>
                <div style={styles.emojiGrid}>
                  {['🎉', '😂', '🔥', '👀', '☠️'].map(emoji => (
                    <button key={emoji} onClick={() => emitEmojiReaction(emoji)} style={styles.emojiSpamBtn}>{emoji}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.decorativeBlob1} />
      <div style={styles.decorativeBlob2} />
      <div style={styles.card}>
        <div style={styles.topBarRow}>
          <h1 style={{ ...styles.title, display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center', flex: 1 }}>
            <Sparkles color="#6366f1" /> Decide For Me!
          </h1>
          <button type="button" onClick={toggleTheme} style={styles.themeToggleBtn}>
            {darkMode ? <Sun size={16} /> : <Moon size={16} />} {darkMode ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>
        <p style={{ textAlign: 'center', color: 'var(--subtext)', marginBottom: '15px' }}>
          Stop arguing. Create a fast room, share the link, vote instantly.
        </p>

        {/* Dice preset injector markup row node button */}
        <button type="button" onClick={handleRandomizePreset} style={styles.diceBtn}>
          <Dices size={16} /> Auto-Fill Funny Random Preset Setup
        </button>

        <form onSubmit={handleCreateRoom}>
          <input
            type="text"
            placeholder="What are we deciding? (e.g., Friday Dinner)"
            value={roomTitle}
            onChange={(e) => setRoomTitle(e.target.value)}
            style={styles.input}
            required
          />

          <h3 style={{ fontSize: '14px', color: '#475569', marginBottom: '8px' }}>Enter Choices:</h3>
          {options.map((option, index) => (
            <input
              key={index}
              type="text"
              placeholder={`Choice #${index + 1}`}
              value={option}
              onChange={(e) => {
                const copy = [...options];
                copy[index] = e.target.value;
                setOptions(copy);
              }}
              style={styles.input}
              required={index < 2}
            />
          ))}

          <button type="button" onClick={handleAddOption} style={styles.secondaryBtn}>
            + Add Another Option
          </button>

          <button type="submit" style={styles.primaryBtn}>
            Generate Direct Room Link
          </button>
        </form>
      </div>
    </div>
  );
}

const styles = {
  container: { background: 'var(--body-bg)', minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', fontFamily: 'Inter, system-ui, sans-serif', padding: '50px 24px', position: 'relative', overflow: 'hidden' },
  decorativeBlob1: { position: 'absolute', top: '-140px', left: '-120px', width: '340px', height: '340px', borderRadius: '9999px', background: 'radial-gradient(circle, rgba(168,85,247,0.28), transparent 55%)', filter: 'blur(80px)', zIndex: 0 },
  decorativeBlob2: { position: 'absolute', bottom: '-100px', right: '-90px', width: '280px', height: '280px', borderRadius: '9999px', background: 'radial-gradient(circle, rgba(34,211,238,0.26), transparent 55%)', filter: 'blur(70px)', zIndex: 0 },
  card: { background: 'var(--card-bg)', padding: '44px', borderRadius: '32px', boxShadow: '0 40px 90px var(--shadow-color)', width: '100%', maxWidth: '1600px', zIndex: 1, border: '1px solid var(--card-border)', display: 'flex', flexDirection: 'column', gap: '24px' },
  title: { fontSize: '36px', fontWeight: '800', color: 'var(--text)', margin: '0 0 8px 0', lineHeight: '1.02' },
  subtitle: { fontSize: '16px', color: 'var(--subtext)', marginTop: 0, marginBottom: '16px', lineHeight: '1.6' },
  input: { width: '100%', padding: '18px', borderRadius: '20px', border: '1px solid var(--input-border)', marginBottom: '14px', boxSizing: 'border-box', fontSize: '15px', backgroundColor: 'var(--input-bg)', color: 'var(--text)', boxShadow: 'inset 0 10px 24px rgba(167,139,250,0.08)' },
  primaryBtn: { width: '100%', padding: '16px', backgroundImage: 'linear-gradient(135deg, #8b5cf6, #0ea5e9)', color: '#ffffff', border: 'none', borderRadius: '18px', cursor: 'pointer', fontWeight: '700', fontSize: '16px', marginTop: '10px', boxShadow: '0 18px 40px rgba(59, 130, 246, 0.24)', transition: 'transform 0.2s ease' },
  secondaryBtn: { width: '100%', padding: '14px', backgroundImage: 'linear-gradient(135deg, #34d399, #38bdf8)', color: '#ffffff', border: 'none', borderRadius: '18px', cursor: 'pointer', fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', transition: 'transform 0.2s ease' },
  shareBtn: { display: 'inline-flex', alignItems: 'center', gap: '10px', padding: '12px 18px', backgroundImage: 'linear-gradient(135deg, #fb7185, #a855f7)', color: '#ffffff', border: 'none', borderRadius: '18px', cursor: 'pointer', fontSize: '14px', marginBottom: '22px', fontWeight: '700' },
  optionsList: { display: 'flex', flexDirection: 'column', gap: '18px', marginBottom: '20px' },
  voteBtn: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderRadius: '24px', cursor: 'pointer', textAlign: 'left', transition: 'all 0.25s ease', fontSize: '15px', border: '1px solid rgba(167,139,250,0.24)', backgroundColor: '#ffffff', minHeight: '78px', boxShadow: '0 18px 36px rgba(168,85,247,0.06)' },
  roomGrid: { display: 'grid', gridTemplateColumns: 'minmax(420px, 1.5fr) minmax(440px, 1fr)', gap: '34px', alignItems: 'start' },
  leftPane: { display: 'flex', flexDirection: 'column', gap: '24px', minWidth: 380 },
  rightPane: { display: 'flex', flexDirection: 'column', gap: '24px', width: '100%' },
  roomHeaderRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '14px', flexWrap: 'wrap' },
  liveBadge: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--badge-text)', fontWeight: '700', background: 'var(--badge-bg)', padding: '10px 14px', borderRadius: '24px', border: '1px solid rgba(124, 58, 237, 0.16)' },
  panelCard: { background: 'var(--panel-bg)', borderRadius: '28px', padding: '26px', boxShadow: 'inset 0 0 0 1px var(--panel-border)', minHeight: '280px' },
  wheelContainer: { width: '100%', maxWidth: '360px', aspectRatio: '1 / 1', margin: '0 auto', display: 'flex', justifyContent: 'center', alignItems: 'center', borderRadius: '50%', overflow: 'hidden', background: 'linear-gradient(135deg, #ffffff, #eef2ff)', boxShadow: '0 24px 50px rgba(59,130,246,0.16)' },
  summaryBar: { position: 'relative', padding: '16px 18px', borderRadius: '22px', backgroundColor: 'var(--input-bg)', boxShadow: '0 20px 40px rgba(99,102,241,0.08)', overflow: 'hidden' },
  summaryTrack: { position: 'absolute', left: 0, bottom: 0, height: '6px', borderRadius: '999px', backgroundImage: 'linear-gradient(90deg, #7c3aed, #2563eb)', transition: 'width 0.35s ease' },
  emojiGrid: { display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '14px' },
  lockBtn: { width: '100%', padding: '16px', backgroundImage: 'linear-gradient(135deg, #ec4899, #f97316)', color: '#ffffff', border: 'none', borderRadius: '18px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: '700' },
  resultBox: { padding: '26px', background: 'var(--panel-bg)', borderRadius: '28px', textAlign: 'center', border: '1px solid rgba(99,102,241,0.16)', boxShadow: '0 18px 40px rgba(99,102,241,0.08)' },
  badge: { background: 'linear-gradient(135deg, rgba(59,130,246,0.18), rgba(168,85,247,0.18))', padding: '8px 12px', borderRadius: '999px', fontSize: '12px', color: '#1e3a8a', fontWeight: '700' },
  emojiSpamBtn: { border: 'none', background: 'linear-gradient(135deg, #fff0b6, #ffc1cb)', color: '#ffffff', fontSize: '30px', padding: '16px', borderRadius: '18px', boxShadow: '0 10px 20px rgba(182, 182, 182, 0.55)', cursor: 'pointer', transition: 'transform 0.15s ease' },
  diceBtn: { width: '100%', padding: '14px', backgroundImage: 'linear-gradient(135deg, #38bdf8, #a78bfa)', color: '#ffffff', border: 'none', borderRadius: '18px', cursor: 'pointer', fontSize: '14px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '18px', transition: 'transform 0.2s ease' },
  headerButtonGroup: { display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center' },
  themeToggleBtn: { display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '12px 16px', background: 'rgba(148, 163, 184, 0.14)', color: 'var(--text)', border: '1px solid rgba(148, 163, 184, 0.25)', borderRadius: '18px', cursor: 'pointer', fontWeight: '700', transition: 'transform 0.2s ease, background 0.2s ease' },
  topBarRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '18px', flexWrap: 'wrap' },
  reactionContainer: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2 },
  floatingEmoji: { position: 'absolute', bottom: '-50px', fontSize: '42px', animation: 'floatUp 2s ease-in-out forwards', opacity: 1, textShadow: '0 4px 24px var(--emoji-shadow)' },
  '@keyframes floatUp': {
    '0%': { transform: 'translateY(0) scale(0.5)', opacity: 1 },
    '100%': { transform: 'translateY(-110vh) scale(1.5)', opacity: 0 }
  }
};

// Injection of keyframes rule into DOM natively to maintain single file component purity
if (typeof window !== 'undefined') {
  const styleSheet = document.createElement("style");
  styleSheet.innerText = `
    @keyframes floatUp {
      0% { transform: translateY(0) scale(0.6) rotate(0deg); opacity: 1; }
      100% { transform: translateY(-105vh) scale(1.4) rotate(360deg); opacity: 0; }
    }
  `;
  document.head.appendChild(styleSheet);
}