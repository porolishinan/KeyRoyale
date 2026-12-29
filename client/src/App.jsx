import { useEffect, useState, useRef} from "react";
import { socket } from "./socket";
import confetti from "canvas-confetti";


function App() {
    const [isConnected, setIsConnected] = useState(false);
    const [roomCode, setRoomCode] = useState("");
    const [joinCode, setJoinCode] = useState("");
    const [username, setUsername] = useState("");
    const [players, setPlayers] = useState([]);
    const [countdown, setCountdown] = useState(null);
    const [isRacing, setIsRacing] = useState(false);
    const [hostId, setHostId] = useState("");
    const [passage, setPassage] = useState("");
    const [typedText, setTypedText] = useState("");
    const [raceStartTime, setRaceStartTime] = useState(null);
    const [totalAttempts, setTotalAttempts] = useState(0);
    const [incorrectAttempts, setIncorrectAttempts] = useState(0);
    const [hasFinished, setHasFinished] = useState(false);
    const [finishTime, setFinishTime] = useState(null);
    const [raceEndTime, setRaceEndTime] = useState(null);
    const [hasEnteredNickname, setHasEnteredNickname] = useState(false);
    const [showRoomSettings, setShowRoomSettings] = useState(false);
    const [maxPlayers, setMaxPlayers] = useState(4);
    const [wordCount, setWordCount] = useState(50);
    const [typingMode, setTypingMode] = useState("random");
    const [activeTypingMode, setActiveTypingMode] = useState("random");
    const [snippetLanguage, setSnippetLanguage] = useState(null);
    const [copied, setCopied] = useState(false);
    const [typingSoundEnabled, setTypingSoundEnabled] = useState(true);
    const [notification, setNotification] = useState(null);
    
    const notificationTimeoutRef = useRef(null);
    const typingInputRef = useRef(null);
    const lastProgressUpdateRef = useRef(0);
    const audioContextRef = useRef(null);
    const ambientMusicGainRef = useRef(null);
    const ambientMusicOscillatorsRef = useRef([]);
    const ambientMusicTimerRef = useRef(null);
    const ambientMusicStartedRef = useRef(false);
    const hasCelebratedRef = useRef(false);
    const previousPlayersRef = useRef([]);

    function showNotification(message, type = "info") {
        setNotification({ message, type });

        if (notificationTimeoutRef.current) {
            clearTimeout(notificationTimeoutRef.current);
        }

        notificationTimeoutRef.current = setTimeout(() => {
            setNotification(null);
        }, 2500);
    }

    async function copyRoomCode() {
        try {
            await navigator.clipboard.writeText(roomCode);
            setCopied(true);
            showNotification("Room code copied!", "success");

            setTimeout(() => {
                setCopied(false);
            }, 1500);

        } catch (error) {
            showNotification(
                "Unable to copy room code. Please copy it manually.",
                "error"
            );
        }
    }

   function createRoom() {
    const name = username.trim();

    if (!name) {
       showNotification("Please enter a nickname!", "error");
        return;
    }

    socket.emit("create-room", {
        username: name,
        maxPlayers: maxPlayers,
        wordCount: wordCount,
        typingMode: typingMode
    }, (response) => {

        if (response.success) {
            setRoomCode(response.roomCode);
            console.log("Room created:", response.roomCode);
            setPlayers(response.players);
            setHostId(response.hostId);
            setShowRoomSettings(false);
        } else {
            showNotification(
                    response.message || "Could not create room.",
                    "error"
                );
        }

    });
    
}

  function joinRoom() {
      const name = username.trim();

      if (!name) {
          showNotification("Please enter a nickname!", "error");
          return;
      }

      if (!joinCode.trim()) {
          showNotification("Please enter a room code!", "error");
          return;
      }

      socket.emit("join-room", {
          roomCode: joinCode,
          username: name
      }, (response) => {

          if (response.success) {
              setRoomCode(response.roomCode);
              console.log("Joined room:", response.roomCode);
              setPlayers(response.players);
              setHostId(response.hostId);
          } else {
              showNotification(response.message, "error");
          }

      });
  }

  function toggleReady() {
      const currentPlayer = players.find(
          (player) => player.id === socket.id
      );

      if (!currentPlayer) {
          return;
      }

      const newReadyStatus = !currentPlayer.ready;

      socket.emit("set-ready", newReadyStatus, (response) => {
          if (!response.success) {
              showNotification("Could not update ready status!", "error");
          }
      });
  }
  function startRace() {
      socket.emit("start-race", (response) => {

          if (!response.success) {
              showNotification(response.message, "error");
              return;
          }

          console.log(response.message);

      });
  }

  const currentPlayer = players.find(
      (player) => player.id === socket.id
  );

  function finishRace(completedText) {

        if (hasFinished) {
            return;
        }

        setHasFinished(true);
        setRaceEndTime(Date.now());

        socket.emit("player-finished", {
            typedText: completedText
        }, (response) => {

            if (response.success) {
                setFinishTime(response.finishTime);
                playGameTone(523, 0.12, 0.04, "sine", 0);
                playGameTone(659, 0.12, 0.04, "sine", 0.13);
                playGameTone(784, 0.22, 0.05, "sine", 0.26);

                console.log(
                    "Official finish time:",
                    response.finishTime / 1000,
                    "seconds"
                );
            } else {
                setHasFinished(false);
                showNotification(response.message, "error");
            }

        });
    }

    function playTypingSound() {
        if (!typingSoundEnabled) return;

        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) return;

        if (!audioContextRef.current) {
            audioContextRef.current = new AudioContextClass();
        }

        const context = audioContextRef.current;

        if (context.state === "suspended") {
            context.resume();
        }

        const oscillator = context.createOscillator();
        const gain = context.createGain();

        oscillator.type = "triangle";

        oscillator.frequency.setValueAtTime(1100, context.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(
            450,
            context.currentTime + 0.025
        );

        gain.gain.setValueAtTime(0.035, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(
            0.001,
            context.currentTime + 0.03
        );

        oscillator.connect(gain);
        gain.connect(context.destination);

        oscillator.start();
        oscillator.stop(context.currentTime + 0.03);
    }

function playGameTone(
    frequency,
    duration = 0.12,
    volume = 0.03,
    waveform = "sine",
    delay = 0
) {
    if (!typingSoundEnabled) return;

    const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return;

    if (!audioContextRef.current) {
        audioContextRef.current = new AudioContextClass();
    }

    const context = audioContextRef.current;

    if (context.state === "suspended") {
        context.resume();
    }

    const startTime = context.currentTime + delay;

    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    oscillator.connect(gain);
    gain.connect(context.destination);

    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.01);
}

function startAmbientMusic() {
    if (!typingSoundEnabled || ambientMusicStartedRef.current) return;

    const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return;

    if (!audioContextRef.current) {
        audioContextRef.current = new AudioContextClass();
    }

    const context = audioContextRef.current;

    if (context.state === "suspended") {
        context.resume();
    }

    const masterGain = context.createGain();

    masterGain.gain.setValueAtTime(0, context.currentTime);
    masterGain.gain.linearRampToValueAtTime(
        0.4,
        context.currentTime + 2
    );

    masterGain.connect(context.destination);
    ambientMusicGainRef.current = masterGain;

    // Soft, original ambient chord progression
    const chords = [
        [261.63, 329.63, 392.00],
        [220.00, 261.63, 329.63],
        [174.61, 220.00, 261.63],
        [196.00, 246.94, 293.66]
    ];

    let chordIndex = 0;

    ambientMusicStartedRef.current = true;

    function playNextChord() {
        if (!ambientMusicStartedRef.current) return;

        const now = context.currentTime;

        // Fade out the previous chord
        ambientMusicOscillatorsRef.current.forEach(({ oscillator, gain }) => {
            gain.gain.cancelScheduledValues(now);
            gain.gain.setTargetAtTime(0, now, 0.3);

            oscillator.stop(now + 1.5);
            oscillator.onended = () => {
                oscillator.disconnect();
                gain.disconnect();
            };
        });

        // Play the next chord
        const newVoices = chords[chordIndex].map(frequency => {
            const oscillator = context.createOscillator();
            const gain = context.createGain();

            oscillator.type = "sine";
            oscillator.frequency.setValueAtTime(frequency, now);

            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(0.22, now + 1.5);

            oscillator.connect(gain);
            gain.connect(masterGain);

            oscillator.start(now);

            return { oscillator, gain };
        });

        ambientMusicOscillatorsRef.current = newVoices;

        chordIndex = (chordIndex + 1) % chords.length;
    }

    playNextChord();

    ambientMusicTimerRef.current = setInterval(playNextChord, 5000);
}

function stopAmbientMusic() {
    const context = audioContextRef.current;
    const masterGain = ambientMusicGainRef.current;

    if (!context || !masterGain || !ambientMusicStartedRef.current) {
        return;
    }

    ambientMusicStartedRef.current = false;

    // Stop the chord loop
    if (ambientMusicTimerRef.current) {
        clearInterval(ambientMusicTimerRef.current);
        ambientMusicTimerRef.current = null;
    }

    const now = context.currentTime;

    // Gradually fade out
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(0, now, 0.25);

    // Stop currently playing notes
    const activeVoices = [...ambientMusicOscillatorsRef.current];
    ambientMusicOscillatorsRef.current = [];

    activeVoices.forEach(({ oscillator }) => {
        try {
            oscillator.stop(now + 1.2);
        } catch (error) {
            // Ignore notes that have already stopped
        }
    });

    // Clean up after fading
    setTimeout(() => {
        masterGain.disconnect();

        if (ambientMusicGainRef.current === masterGain) {
            ambientMusicGainRef.current = null;
        }
    }, 1500);
}

  const progress = passage.length > 0
  ? Math.floor((typedText.length / passage.length) * 100)
  : 0;

  const correctCharacters = typedText.split("").filter(
    (char, index) => char === passage[index]
  ).length;

  const elapsedMinutes = raceStartTime
    ? ((raceEndTime ?? Date.now()) - raceStartTime) / 60000
    : 0;

  const wpm = elapsedMinutes > 0
    ? Math.round((correctCharacters / 5) / elapsedMinutes)
    : 0;

  const accuracy = totalAttempts > 0
    ? Math.round(
        ((totalAttempts - incorrectAttempts) / totalAttempts) * 100
      )
    : 0;

    const allPlayersFinished =
    players.length > 0 && players.every((player) => player.finished);

    useEffect(() => {
        previousPlayersRef.current = players;
    }, [players]);

    useEffect(() => {

        function onConnect() {
            setIsConnected(true);
            console.log("Connected to backend:", socket.id);
        }

        function onDisconnect() {
            setIsConnected(false);
            console.log("Disconnected from backend");
        }
        function onPlayerJoined(updatedPlayers) {
            setPlayers(updatedPlayers);
            playGameTone(740, 0.13, 0.04, "triangle");
        }
        function onPlayerLeft(updatedPlayers) {
            setPlayers(updatedPlayers);
            // Player left sound
            playGameTone(440, 0.12, 0.05, "triangle");
        }

        function onPlayerListUpdated(updatedPlayers) {
            const previousPlayers = previousPlayersRef.current;

            const becameReady = updatedPlayers.some(player => {
                const previous = previousPlayers.find(p => p.id === player.id);
                return previous && !previous.ready && player.ready;
            });

            const becameNotReady = updatedPlayers.some(player => {
                const previous = previousPlayers.find(p => p.id === player.id);
                return previous && previous.ready && !player.ready;
            });

            if (becameReady) {
                playGameTone(880, 0.12, 0.06, "triangle");
            } else if (becameNotReady) {
                playGameTone(520, 0.12, 0.04, "triangle");
            }

            setPlayers(updatedPlayers);
        }
        function onCountdown(count) {
            stopAmbientMusic();
            setCountdown(count);

            if (count === 1) {
                // Final countdown beep
                playGameTone(880, 0.18, 0.04, "sine");
            } else {
                // Regular countdown beep
                playGameTone(520, 0.12, 0.03, "sine");
            }
        }
        function onCountdownCancelled(data) {
            setCountdown(null);
            startAmbientMusic();

            if (data?.message) {
                showNotification(data.message, "info");
            }
        }
        function onRaceStarted(data) {
            setCountdown(null);
            playGameTone(660, 0.14, 0.04, "sine", 0);
            playGameTone(880, 0.2, 0.04, "sine", 0.16);
            setIsRacing(true);
            setPassage(data.passage);
            setActiveTypingMode(data.typingMode);
            setSnippetLanguage(data.snippetLanguage);

            setRaceStartTime(null);
            setTypedText("");
            setTotalAttempts(0);
            setIncorrectAttempts(0);
            setHasFinished(false);
            setFinishTime(null);
            setRaceEndTime(null);
            

            console.log("Race started at:", data.startTime);
        }
        function onHostChanged(newHostId) {
            setHostId(newHostId);
            console.log("New host:", newHostId);
        }

        function onPlayerStatsUpdated(updatedPlayers) {
            setPlayers(updatedPlayers);
        }

        function onPlayerFinished(updatedPlayers) {
            setPlayers(updatedPlayers);
        }

        function onReturnedToLobby(data) {
            setPlayers(data.players);
            setHostId(data.hostId);

            setIsRacing(false);
            setCountdown(null);

            setPassage("");
            setTypedText("");

            setRaceStartTime(null);
            setRaceEndTime(null);
            setTotalAttempts(0);
            setIncorrectAttempts(0);

            setHasFinished(false);
            setFinishTime(null);

            setSnippetLanguage(null);
        }
        socket.on("connect", onConnect);
        socket.on("disconnect", onDisconnect);
        socket.on("countdown", onCountdown);
        socket.on("countdown-cancelled", onCountdownCancelled);
        socket.on("race-started", onRaceStarted);
        socket.on("player-joined", onPlayerJoined);
        socket.on("player-left", onPlayerLeft);
        socket.on("player-list-updated", onPlayerListUpdated);
        socket.on("player-stats-updated", onPlayerStatsUpdated);
        socket.on("host-changed", onHostChanged);
        socket.on("player-finished", onPlayerFinished);
        socket.on("returned-to-lobby", onReturnedToLobby);
        socket.connect();
        return () => {
            socket.off("connect", onConnect);
            socket.off("disconnect", onDisconnect);
            socket.off("countdown", onCountdown);
            socket.off("countdown-cancelled", onCountdownCancelled);
            socket.off("race-started", onRaceStarted);
            socket.off("player-joined", onPlayerJoined);
            socket.off("player-left", onPlayerLeft);
            socket.off("player-list-updated", onPlayerListUpdated);
            socket.off("player-stats-updated", onPlayerStatsUpdated);
            socket.off("host-changed", onHostChanged);
            socket.off("player-finished", onPlayerFinished);
            socket.off("returned-to-lobby", onReturnedToLobby);
            socket.disconnect();
        };

    }, []);

    function handleTyping(e) {
        const value = e.target.value;

        if (raceStartTime === null && value.length > 0) {
            setRaceStartTime(Date.now());
        }

        let commonLength = 0;

        while (
            commonLength < typedText.length &&
            commonLength < value.length &&
            typedText[commonLength] === value[commonLength]
        ) {
            commonLength++;
        }

        const newlyTyped = value.slice(commonLength);

        if (newlyTyped.length > 0) {
            let newMistakes = 0;

            for (let i = 0; i < newlyTyped.length; i++) {
                const passageIndex = commonLength + i;

                if (newlyTyped[i] !== passage[passageIndex]) {
                    newMistakes++;
                }
            }

            setTotalAttempts(prev => prev + newlyTyped.length);

            if (newMistakes > 0) {
                setIncorrectAttempts(prev => prev + newMistakes);
            }
        }

        setTypedText(value);
        if (value=== passage) {
            finishRace(value);
        }
    }

    function handleTypingKeyDown(e) {

        // Play typing sound for actual typing keys
        if (
            (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) ||
            ["Backspace", "Enter", "Tab"].includes(e.key)
        ) {
            playTypingSound();
        }

        if (activeTypingMode !== "code" || e.key !== "Tab") {
            return;
        }

        e.preventDefault();

        const input = e.currentTarget;
        const start = input.selectionStart;
        const end = input.selectionEnd;

        const newValue =
            typedText.slice(0, start) +
            "    " +
            typedText.slice(end);

        if (newValue.length > passage.length) {
            return;
        }

        handleTyping({ target: { value: newValue } });

        const newPosition = start + 4;

        requestAnimationFrame(() => {
            input.selectionStart = newPosition;
            input.selectionEnd = newPosition;
        });
    }

    useEffect(() => {
        const shouldPlayMusic =
            hasEnteredNickname &&
            typingSoundEnabled &&
            countdown === null &&
            (!isRacing || allPlayersFinished);

        if (shouldPlayMusic) {
            startAmbientMusic();
        } else {
            stopAmbientMusic();
        }
    }, [
        hasEnteredNickname,
        typingSoundEnabled,
        countdown,
        isRacing,
        allPlayersFinished
    ]);
    
    useEffect(() => {
        if (isRacing && passage) {
            typingInputRef.current?.focus();
        }
    }, [isRacing, passage]);

    useEffect(() => {

        if (!isRacing || !passage || typedText.length === 0) {
            return;
        }

        const now = Date.now();

        // Allow at most one update every 200 milliseconds
        if (now - lastProgressUpdateRef.current < 200) {
            return;
        }

        lastProgressUpdateRef.current = now;

        socket.emit("progress-update", {
            progress: progress,
            wpm: wpm,
            accuracy: accuracy,
            position: typedText.length
        });

    }, [isRacing, passage, typedText, progress, wpm, accuracy]);



    useEffect(() => {
        if (!allPlayersFinished) {
            hasCelebratedRef.current = false;
            return;
        }

        if (hasCelebratedRef.current) return;

        hasCelebratedRef.current = true;
        startAmbientMusic();
        // Leaderboard celebration jingle
        playGameTone(523, 0.15, 0.05, "sine", 0);
        playGameTone(659, 0.15, 0.05, "sine", 0.16);
        playGameTone(784, 0.15, 0.05, "sine", 0.32);
        playGameTone(1047, 0.35, 0.06, "sine", 0.48);

        const colors = [
            "#FFD166",
            "#52D6D0",
            "#9B7BFF",
            "#FF8297",
            "#70D6A3"
        ];

        // Main confetti burst
        confetti({
            particleCount: 120,
            spread: 100,
            startVelocity: 45,
            origin: { x: 0.5, y: 0.65 },
            colors
        });

        // Burst from the left
        confetti({
            particleCount: 45,
            angle: 60,
            spread: 65,
            origin: { x: 0, y: 0.65 },
            colors
        });

        // Burst from the right
        confetti({
            particleCount: 45,
            angle: 120,
            spread: 65,
            origin: { x: 1, y: 0.65 },
            colors
        });

    }, [allPlayersFinished]);

    const leaderboard = [...players].sort((a, b) => {
        if (a.finished && b.finished) {
            return a.finishTime - b.finishTime;
        }

        if (a.finished) return -1;
        if (b.finished) return 1;

        return (b.progress ?? 0) - (a.progress ?? 0);
    });

    const canStartRace =
    players.length >= 2 &&
    players.every((player) => player.ready);

    return (
        <div className="kr-app-shell min-h-screen text-white flex flex-col items-center justify-center px-4 py-8">

        {notification && (
            <div
                role="status"
                className="fixed right-6 top-6 z-[100] flex items-center gap-3 rounded-xl border-2 bg-[#211D35] px-5 py-4 shadow-[4px_4px_0px_#0D0B18] animate-[slideIn_0.2s_ease-out]"
                style={{
                    borderColor:
                        notification.type === "success" ? "#70D6A3" :
                        notification.type === "error" ? "#FF8297" :
                        "#52D6D0"
                }}
            >
                <span className="text-xl">
                    {notification.type === "success" ? "✓" :
                    notification.type === "error" ? "!" : "ℹ"}
                </span>

                <p className="font-semibold text-white">
                    {notification.message}
                </p>
            </div>
        )}

        <div className="flex items-center gap-3">

            <svg
                width="48"
                height="48"
                viewBox="0 0 48 48"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
            >
                <rect
                    x="3"
                    y="8"
                    width="42"
                    height="32"
                    rx="9"
                    fill="#2B2542"
                    stroke="#9B7BFF"
                    strokeWidth="2.5"
                />

                {/* Colourful keyboard keys */}
                <rect x="9" y="14" width="6" height="6" rx="2" fill="#52D6D0"/>
                <rect x="18" y="14" width="6" height="6" rx="2" fill="#FF8297"/>
                <rect x="27" y="14" width="6" height="6" rx="2" fill="#FFD166"/>
                <rect x="36" y="14" width="4" height="6" rx="1.5" fill="#70D6A3"/>

                <rect x="9" y="23" width="6" height="6" rx="2" fill="#A78BFA"/>
                <rect x="18" y="23" width="6" height="6" rx="2" fill="#70D6A3"/>
                <rect x="27" y="23" width="6" height="6" rx="2" fill="#52D6D0"/>
                <rect x="36" y="23" width="4" height="6" rx="1.5" fill="#FF8297"/>

                {/* Spacebar */}
                <rect x="14" y="32" width="21" height="3.5" rx="1.75" fill="#FFD166"/>
            </svg>

            <h1
                className="text-4xl font-bold tracking-wide text-white"
                style={{ fontFamily: "'Chakra Petch', sans-serif" }}
            >
                Key<span className="text-[#9B7BFF]">Royale</span>
            </h1>

        </div>

            {!hasEnteredNickname ? (
    <div className="mt-16 w-full max-w-xl">

        <div className="rounded-2xl border-2 border-[#39304D] bg-[#211D35] p-8 shadow-[6px_6px_0px_#0D0B18]">

            {/* Welcome heading */}
            <div className="text-center">

                <div className="mb-5 flex justify-center gap-3 text-4xl">
                    <span>🦊</span>
                    <span>🐸</span>
                    <span>🐼</span>
                    <span>🐯</span>
                    <span>🐧</span>
                </div>

                <p className="text-sm font-bold tracking-widest text-[#9B7BFF]">
                    PLAYER 1
                </p>

                <h2 className="mt-2 text-4xl font-bold text-white">
                    What's your name?
                </h2>

                <p className="mt-2 text-[#B8AECF]">
                    Choose a nickname to enter the arena.
                </p>

            </div>


            {/* Nickname input */}
            <div className="mt-8">

                <input
                    type="text"
                    placeholder="Your nickname..."
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    maxLength={16}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && username.trim()) {
                            setUsername(username.trim());
                            setHasEnteredNickname(true);
                        }
                    }}
                    className="w-full rounded-xl border-2 border-[#39304D] bg-[#171426] px-5 py-4 text-lg text-white outline-none transition placeholder:text-[#777086] focus:border-[#9B7BFF]"
                />

                <button
                    onClick={() => {
                        if (username.trim()) {
                            setUsername(username.trim());
                            setHasEnteredNickname(true);
                            startAmbientMusic();
                        }
                    }}
                    disabled={!username.trim()}
                    className="mt-4 w-full rounded-xl border-2 border-[#6D4ACB] bg-[#9B7BFF] px-5 py-4 text-lg font-bold text-[#171426] shadow-[0px_4px_0px_#6D4ACB] transition hover:brightness-110 active:translate-y-1 active:shadow-none disabled:cursor-not-allowed disabled:opacity-40"
                >
                    Let's Play! →
                </button>

            </div>


            <div className="mt-6 text-center text-xs text-[#B8AECF]">
                Up to 16 characters·
            </div>

        </div>

    </div>
       ) : !roomCode ? (

            <div className="mt-12 grid w-full max-w-5xl grid-cols-1 gap-6 md:grid-cols-2">

                {/* LEFT PANEL - JOIN / CREATE ROOM */}
                <div className="rounded-2xl border-2 border-[#39304D] bg-[#211D35] p-7 shadow-[5px_5px_0px_#0D0B18]">

                    <h2 className="mb-6 text-2xl font-bold">
                        Join a Room
                    </h2>

                    <input
                        type="text"
                        placeholder="Enter 6-character room code"
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        maxLength={6}
                        className="w-full rounded-xl border-2 border-[#39304D] bg-[#171426] px-4 py-3 text-white outline-none transition placeholder:text-[#777086] focus:border-[#52D6D0]"
                    />

                    <button
                        onClick={joinRoom}
                        className="mt-4 w-full rounded-xl border-2 border-[#2E9E9A] bg-[#52D6D0] p-3 font-bold text-[#171426] shadow-[0_4px_0_#2E9E9A] transition hover:brightness-110 active:translate-y-1 active:shadow-none"
                    >
                        Join Room
                    </button>

                    <div className="my-8 border-t border-gray-700"></div>

                    <h2 className="mb-3 text-2xl font-bold">
                        Create a Room
                    </h2>

                    <p className="mb-5 text-sm text-gray-400">
                        Configure your race settings and create a room for others to join.
                    </p>

                    <button
                        onClick={createRoom}
                        className="w-full rounded-xl border-2 border-[#7456D6] bg-[#9B7BFF] p-3 font-bold text-[#171426] shadow-[0_4px_0_#7456D6] transition hover:brightness-110 active:translate-y-1 active:shadow-none"
                    >
                        Create Room
                    </button>

                </div>


                {/* RIGHT PANEL - ROOM SETTINGS */}
                <div className="rounded-2xl border-2 border-[#39304D] bg-[#211D35] p-7 shadow-[5px_5px_0px_#0D0B18]">

                    <h2 className="mb-6 text-2xl font-bold">
                        Room Settings
                    </h2>

                    <label className="mb-2 block text-gray-300">
                        Maximum Players
                    </label>

                    <select
                        value={maxPlayers}
                        onChange={(e) => setMaxPlayers(Number(e.target.value))}
                        className="mb-6 w-full rounded-xl border-2 border-[#39304D] bg-[#171426] p-3 text-white outline-none focus:border-[#9B7BFF]"
                    >
                        <option value={2}>2 Players</option>
                        <option value={4}>4 Players</option>
                        <option value={6}>6 Players</option>
                        <option value={8}>8 Players</option>
                    </select>


                    <label className="mb-2 block text-gray-300">
                        Typing Mode
                    </label>

                    <select
                        value={typingMode}
                        onChange={(e) => setTypingMode(e.target.value)}
                        className="mb-6 w-full rounded-xl border-2 border-[#39304D] bg-[#171426] p-3 text-white outline-none focus:border-[#9B7BFF]"
                    >
                        <option value="random">Random Words</option>
                        <option value="code">Code Mode</option>
                    </select>


                    {typingMode === "random" && (
                        <>
                            <label className="mb-2 block text-gray-300">
                                Number of Words
                            </label>

                            <select
                                value={wordCount}
                                onChange={(e) => setWordCount(Number(e.target.value))}
                                className="w-full rounded-xl border-2 border-[#39304D] bg-[#171426] p-3 text-white outline-none focus:border-[#9B7BFF]"
                            >
                                <option value={20}>20 Words</option>
                                <option value={50}>50 Words</option>
                                <option value={100}>100 Words</option>
                            </select>
                        </>
                    )}

                    {typingMode === "code" && (
                        <p className="text-sm text-gray-400">
                            A random programming snippet will be selected for your race.
                        </p>
                    )}

                </div>

            </div>

        ) : null}
        {/* COUNTDOWN */}
            {countdown !== null && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171426]/95">

                    <div className="w-full max-w-sm rounded-2xl border-2 border-[#39304D] bg-[#211D35] p-10 text-center shadow-[6px_6px_0px_#0D0B18]">

                        <div className="mb-4 flex justify-center gap-3 text-3xl">
                            <span>🦊</span>
                            <span>🐼</span>
                            <span>🐸</span>
                        </div>

                        <p className="text-sm font-bold tracking-widest text-[#52D6D0]">
                            GET READY!
                        </p>

                        <h1
                            key={countdown}
                            className="my-5 animate-[countdownPop_0.45s_ease-out] text-9xl font-bold text-[#FFD166]"
                            style={{ fontFamily: "'Chakra Petch', sans-serif" }}
                        >
                            {countdown}
                        </h1>

                        <p className="text-[#B8AECF]">
                            Your race is about to begin!
                        </p>

                    </div>

                </div>
            )}


        {/* RACE SCREEN */}
        {isRacing && passage && (
            <div className="mt-10 grid w-full max-w-7xl grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                {/* RACE HEADER */}
                <div className="col-span-full flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#39304D] bg-[#211D35] px-5 py-4 shadow-[4px_4px_0px_#0D0B18]">

                    <div>
                        <p className="text-xs text-gray-400">ROOM</p>
                        <p className="font-bold tracking-widest text-[#52D6D0]">
                            {roomCode}
                        </p>
                    </div>

                    <p className="text-xs font-bold tracking-wider text-[#B8AECF]">
                        TYPING MODE
                    </p>

                    <p className="font-bold text-white">
                        {activeTypingMode === "code"
                            ? `Code Mode${snippetLanguage ? ` · ${snippetLanguage}` : ""}`
                            : "Random Words"}
                    </p>
                    <button
                        onClick={() => setTypingSoundEnabled(prev => !prev)}
                        className="rounded-xl border-2 border-[#7456D6] bg-[#9B7BFF] px-4 py-2 font-bold text-[#171426] transition hover:brightness-110 active:translate-y-0.5"
                    >
                        {typingSoundEnabled ? "🔊 Sound On" : "🔇 Sound Off"}
                    </button>
                    <button
                        onClick={copyRoomCode}
                        className="rounded-xl border-2 border-[#2E9F9A] bg-[#52D6D0] px-4 py-2 font-bold text-[#171426] transition hover:brightness-110 active:translate-y-0.5"
                    >
                        {copied ? "Copied!" : "Copy Room Code"}
                    </button>

                </div>
                {/* LEFT SIDE */}
                <div className="min-w-0 space-y-5">

                    {/* TYPING AREA */}
                    <div className="min-h-[260px] max-h-[520px] overflow-y-auto rounded-2xl border-2 border-[#39304D] bg-[#211D35] p-7 shadow-[5px_5px_0px_#0D0B18]">

                        <div className="mb-5 flex items-center justify-between">
                            <h2 className="text-lg font-semibold text-blue-400">
                                {activeTypingMode === "code"
                                    ? "Type this code:"
                                    : "Type this passage:"}
                            </h2>

                            {activeTypingMode === "code" && snippetLanguage && (
                                <span className="rounded-lg bg-gray-800 px-3 py-1 text-sm text-gray-400">
                                    {snippetLanguage}
                                </span>
                            )}
                        </div>

                        <p
                            className={`whitespace-pre-wrap break-words cursor-text select-none ${
                                activeTypingMode === "code"
                                    ? "font-mono text-[15px] leading-7 text-left"
                                    : "text-xl leading-9 tracking-wide"
                            }`}
                            onClick={() => typingInputRef.current?.focus()}
                            onCopy={(e) => e.preventDefault()}
                            onContextMenu={(e) => e.preventDefault()}
                        >
                            {passage.split("").map((char, index) => {
                                const isTyped = index < typedText.length;
                                const isCorrect = typedText[index] === char;

                                const displayedChar = !isTyped
                                    ? char
                                    : isCorrect
                                        ? char
                                        : typedText[index] === " "
                                            ? "·"
                                            : typedText[index];

                                let charColor = "text-gray-400";

                                if (isTyped) {
                                    charColor = isCorrect
                                        ? "text-green-500"
                                        : "text-red-500";
                                }

                                return (
                                    <span
                                        key={index}
                                        className={`relative ${
                                            index === typedText.length && !hasFinished
                                                ? "before:content-[''] before:absolute before:left-0 before:top-0 before:h-[1.2em] before:w-[2px] before:rounded-full before:bg-[#52D6D0] before:animate-pulse"
                                                : ""
                                        }`}
                                    >

                                        {/* Other players' ghost cursors */}
                                        {players
                                            .filter(player =>
                                                player.id !== socket.id &&
                                                player.position === index &&
                                                player.position > 0 &&
                                                !player.finished
                                            )
                                            .map((player, cursorIndex) => (
                                                <span
                                                    key={player.id}
                                                    className="pointer-events-none absolute top-0 z-10 h-[1.2em] w-[2px]"
                                                    style={{
                                                        left: `${cursorIndex * 4}px`,
                                                        backgroundColor: player.color
                                                    }}
                                                />
                                            ))}

                                        {/* Actual typed character */}
                                        <span className={charColor}>
                                            {displayedChar}
                                        </span>

                                    </span>
                                );
                            })}
                        </p>

                        {/* INVISIBLE TYPING INPUT */}
                        <textarea
                            ref={typingInputRef}
                            value={typedText}
                            onChange={handleTyping}
                            onKeyDown={handleTypingKeyDown}
                            onPaste={(e) => e.preventDefault()}
                            disabled={hasFinished}
                            maxLength={passage.length}
                            spellCheck={false}
                            autoCorrect="off"
                            autoCapitalize="off"
                            aria-label="Typing input"
                            style={{
                                position: "fixed",
                                left: 0,
                                top: 0,
                                width: "1px",
                                height: "1px",
                                opacity: 0,
                                padding: 0,
                                border: 0,
                                overflow: "hidden",
                                pointerEvents: "none"
                            }}
                        />

                    </div>


                    {/* PROGRESS BAR */}
                    <div className="rounded-2xl border-2 border-[#39304D] bg-[#211D35] p-5 shadow-[4px_4px_0px_#0D0B18]">

                        <div className="mb-3 flex justify-between">
                            <span className="text-gray-400">Progress</span>
                            <span className="font-semibold text-green-400">
                                {progress}%
                            </span>
                        </div>

                        <div className="h-3 w-full overflow-hidden rounded-full bg-[#39304D]">
                            <div
                                className="h-3 rounded-full bg-green-500 transition-all duration-150"
                                style={{ width: `${progress}%` }}
                            />
                        </div>

                    </div>


                    {/* PERSONAL STATISTICS */}
                    <div className="grid grid-cols-3 gap-3">

                        {/* WPM */}
                        <div className="rounded-xl border-2 border-[#52D6D0] bg-[#211D35] p-4 text-center shadow-[3px_3px_0px_#0D0B18]">
                            <p className="text-sm font-bold text-white">
                                WPM
                            </p>
                            <p className="mt-2 text-3xl font-bold text-[#52D6D0]">
                                {wpm}
                            </p>
                        </div>

                        {/* ACCURACY */}
                        <div className="rounded-xl border-2 border-[#70D6A3] bg-[#211D35] p-4 text-center shadow-[3px_3px_0px_#0D0B18]">
                            <p className="text-sm font-bold text-white">
                                Accuracy
                            </p>
                            <p className="mt-2 text-3xl font-bold text-[#70D6A3]">
                                {accuracy}%
                            </p>
                        </div>

                        {/* PROGRESS */}
                        <div className="rounded-xl border-2 border-[#9B7BFF] bg-[#211D35] p-4 text-center shadow-[3px_3px_0px_#0D0B18]">
                            <p className="text-sm font-bold text-white">
                                Progress
                            </p>
                            <p className="mt-2 text-3xl font-bold text-[#9B7BFF]">
                                {progress}%
                            </p>
                        </div>

                    </div>


                    {/* COMPLETION RESULT */}
                    {hasFinished && finishTime !== null && (
                        <div className="rounded-2xl border-2 border-[#FFD166] bg-[#211D35] p-6 text-center shadow-[5px_5px_0px_#0D0B18]">

                            <div className="mb-3 text-5xl">
                                🏆
                            </div>

                            <p className="text-sm font-bold tracking-widest text-[#FFD166]">
                                FINISH LINE!
                            </p>

                            <h2 className="mt-2 text-3xl font-bold text-white">
                                Race Completed!
                            </h2>

                            <p className="mt-2 text-[#B8AECF]">
                                Nice typing! You made it to the finish.
                            </p>

                            {/* FINISH TIME */}
                            <div className="my-6 rounded-xl border border-[#39304D] bg-[#171426] p-5">

                                <p className="text-sm font-semibold text-white">
                                    Your Official Time
                                </p>

                                <p className="mt-2 text-5xl font-bold text-[#FFD166]"
                                style={{ fontFamily: "'Chakra Petch', sans-serif" }}
                                >
                                    {(finishTime / 1000).toFixed(2)}
                                    <span className="ml-1 text-xl">s</span>
                                </p>

                            </div>

                            {/* FINAL STATS */}
                            <div className="grid grid-cols-2 gap-3">

                                <div className="rounded-xl border border-[#52D6D0] bg-[#52D6D0]/10 p-4">
                                    <p className="text-sm font-bold text-white">
                                        WPM
                                    </p>
                                    <p className="mt-2 text-3xl font-bold text-[#52D6D0]">
                                        {wpm}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-[#70D6A3] bg-[#70D6A3]/10 p-4">
                                    <p className="text-sm font-bold text-white">
                                        Accuracy
                                    </p>
                                    <p className="mt-2 text-3xl font-bold text-[#70D6A3]">
                                        {accuracy}%
                                    </p>
                                </div>

                            </div>

                            <p className="mt-5 text-xs text-[#B8AECF]">
                                Waiting for the other players to finish...
                            </p>

                        </div>
                    )}
                </div>


                {/* RIGHT SIDE - LIVE PLAYERS / FINAL LEADERBOARD */}
               <div
                className={
                            allPlayersFinished
                                ? "fixed inset-0 z-50 flex items-center justify-center bg-[#0D0B18]/75 p-4 backdrop-blur-sm"
                                : "rounded-2xl border-2 border-[#39304D] bg-[#211D35] p-5 shadow-[5px_5px_0px_#0D0B18]"
                        }
                    >
                    {allPlayersFinished ? (
                        <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto animate-[leaderboardPop_0.35s_ease-out] rounded-2xl border-2 border-[#39304D] bg-[#211D35] p-6 shadow-[7px_7px_0px_#0D0B18]">
                            <div className="mb-8 text-center">
                                <p className="text-xs font-extrabold tracking-[0.3em] text-[#52D6D0]">
                                    KEYROYALE · RACE RESULTS
                                </p>

                                <h2 className="mt-2 text-4xl font-bold text-white">
                                    🏁 LEADERBOARD
                                </h2>

                                <p className="mt-2 text-sm text-[#B8AECF]">
                                    The race is over. Here's how everyone did!
                                </p>
                            </div>

                            <div className={`mx-auto mb-8 grid w-full ${
                                        leaderboard.length === 2
                                            ? "max-w-[460px] grid-cols-2"
                                            : "grid-cols-3"
                                    } items-end gap-2 sm:gap-4`}>

                                {[leaderboard[1], leaderboard[0], leaderboard[2]].map((player) => {
                                    if (!player) return null;

                                    const rank = leaderboard.indexOf(player) + 1;

                                    const accent =
                                        rank === 1 ? "#FFD166" :
                                        rank === 2 ? "#C0C0C0" :
                                        "#CD7F32";

                                    const medal =
                                        rank === 1 ? "🥇" :
                                        rank === 2 ? "🥈" : "🥉";

                                    return (
                                        <div
                                            key={player.id}
                                            className={`flex ${
                                                rank === 1 ? "min-h-[300px]" :
                                                rank === 2 ? "min-h-[270px]" :
                                                "min-h-[250px]"
                                            } flex-col items-center justify-end rounded-2xl border-2 bg-[#171426] px-2 py-4 text-center shadow-[4px_4px_0px_#0D0B18]`}
                                            style={{
                                                borderColor: accent,
                                                backgroundColor: `${accent}12`
                                            }}
                                        >

                                            <span className="mb-2 text-3xl">
                                                {medal}
                                            </span>

                                            <span className="text-4xl">
                                                {player.animal || "🎮"}
                                            </span>

                                            <p className="mt-2 w-full truncate text-sm font-bold text-white">
                                                {player.name}
                                                {player.id === socket.id ? " (You)" : ""}
                                            </p>

                                            <p
                                                className="mt-1 text-xs font-extrabold"
                                                style={{ color: accent }}
                                            >
                                                {rank === 1 ? "1ST PLACE" :
                                                rank === 2 ? "2ND PLACE" :
                                                "3RD PLACE"}
                                            </p>

                                            <p
                                                className="mt-2 text-xl font-extrabold"
                                                style={{ color: accent }}
                                            >
                                                {(player.finishTime / 1000).toFixed(2)}s
                                            </p>

                                            <div className="mt-3 flex gap-3 text-xs">
                                                <div>
                                                    <p className="text-[#B8AECF]">WPM</p>
                                                    <p className="font-bold text-[#52D6D0]">
                                                        {player.wpm ?? 0}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-[#B8AECF]">ACC</p>
                                                    <p className="font-bold text-[#70D6A3]">
                                                        {player.accuracy ?? 0}%
                                                    </p>
                                                </div>
                                            </div>

                                        </div>
                                    );
                                })}

                            </div>

                            {leaderboard.length > 3 && (
                                <div className="mt-6 space-y-2">

                                    <p className="mb-3 text-sm font-bold tracking-wider text-[#B8AECF]">
                                        OTHER PLAYERS
                                    </p>

                                    {leaderboard.slice(3).map((player, index) => (
                                        <div
                                            key={player.id}
                                            className="flex items-center justify-between rounded-xl border border-[#39304D] bg-[#171426] p-3"
                                        >
                                            <div className="flex items-center gap-3">
                                                <span className="font-bold text-[#B8AECF]">
                                                    #{index + 4}
                                                </span>

                                                <span className="text-xl">
                                                    {player.animal || "🎮"}
                                                </span>

                                                <span className="font-semibold text-white">
                                                    {player.name}
                                                </span>
                                            </div>

                                            <span className="font-bold text-white">
                                                {(player.finishTime / 1000).toFixed(2)}s
                                            </span>
                                        </div>
                                    ))}

                                </div>
                            )}
                            {hostId === socket.id && (
                                <button
                                    onClick={() => {
                                        socket.emit("return-to-lobby", (response) => {
                                            if (!response?.success) {
                                                showNotification(
                                                    response?.message || "Could not return to lobby.",
                                                    "error"
                                                );
                                            }
                                        });
                                    }}
                                    className="mt-5 w-full rounded-lg bg-blue-600 px-5 py-3 font-semibold hover:bg-blue-700"
                                >
                                    Back to Lobby
                                </button>
                            )}
                        </div>
                    ) : (
                        <>
                            <div className="mb-5">
                                <h2 className="text-2xl font-bold text-white">
                                    Players
                                </h2>

                                <p className="mt-1 text-sm text-[#B8AECF]">
                                    Live race statistics
                                </p>
                            </div>

                            {players.map((player) => (
                                <div
                                    key={player.id}
                                    className="mb-4 rounded-xl border-2 bg-[#171426] p-4 shadow-[3px_3px_0px_#0D0B18] transition-transform duration-200 hover:-translate-y-0.5"
                                    style={{
                                        borderColor: player.color,
                                        backgroundColor: `${player.color}12`
                                    }}
                                >

                                    <div className="flex items-center gap-3">

                                        <div
                                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-2xl"
                                            style={{
                                                color: player.color,
                                                borderColor: player.color,
                                                backgroundColor: `${player.color}20`
                                            }}
                                        >
                                            {player.animal}
                                        </div>

                                        <div>
                                            <p className="font-semibold">
                                                {player.name}
                                            </p>

                                            {player.id === socket.id && (
                                                <span className="text-xs text-blue-400">
                                                    You
                                                </span>
                                            )}

                                            {hostId === player.id && (
                                                <p className="text-xs text-blue-400">
                                                    Host
                                                </p>
                                            )}
                                        </div>

                                    </div>

                                    <div className="mt-4 grid grid-cols-2 gap-2">

                                        <div>
                                            <p className="text-xs text-gray-400">WPM</p>
                                            <p className="font-bold text-blue-400">
                                                {player.wpm ?? 0}
                                            </p>
                                        </div>

                                        <div>
                                            <p className="text-xs text-gray-400">Accuracy</p>
                                            <p className="font-bold text-yellow-400">
                                                {player.accuracy ?? 0}%
                                            </p>
                                        </div>

                                    </div>

                                    <div className="mt-3">

                                        <div className="mb-2 flex justify-between text-xs text-gray-400">
                                            <span>Progress</span>
                                            <span>{player.progress ?? 0}%</span>
                                        </div>

                                        <div className="h-3 w-full overflow-hidden rounded-full bg-[#39304D]">
                                        <div
                                            className="h-3 rounded-full transition-all duration-200"
                                            style={{
                                                width: `${player.progress ?? 0}%`,
                                                backgroundColor: player.color
                                            }}
                                        />
                                    </div>

                                    </div>

                                    {player.finished && (
                                        <p className="mt-3 text-sm font-semibold text-green-400">
                                            Finished in {(player.finishTime / 1000).toFixed(2)}s
                                        </p>
                                    )}

                                </div>
                            ))}
                        </>
                    )}

                </div>

            </div>
        )}


        {/* WAITING LOBBY */}
        {roomCode && !isRacing && countdown === null && (
            <div className="mt-10 w-full max-w-xl rounded-2xl border-2 border-[#39304D] bg-[#211D35] p-7 shadow-[5px_5px_0px_#0D0B18]">
                <div className="mb-5 text-center">

                    <p className="text-sm text-gray-400">
                        Room Code
                    </p>

                    <p className="mt-1 text-3xl font-bold tracking-widest text-blue-400">
                        {roomCode}
                    </p>

                    <button
                        onClick={copyRoomCode}
                        className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold hover:bg-blue-700"
                    >
                        {copied ? "Copied!" : "Copy Room Code"}
                    </button>

                </div>


                <h2 className="mb-4 text-xl font-bold">
                    Players in Room
                </h2>


                {players.map((player) => (
                    <div
                        className="mb-3 animate-[playerPopIn_0.25s_ease-out] rounded-xl border-2 bg-[#171426] p-4 shadow-[3px_3px_0px_#0D0B18] transition-transform duration-200 hover:-translate-y-0.5"
                        
                        style={{
                            borderColor: player.color,
                            backgroundColor: `${player.color}12`
                        }}
                    >

                        <div className="flex items-center justify-between">

                            <div className="flex items-center gap-3">

                                <div
                                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-2xl"
                                    style={{
                                        color: player.color,
                                        borderColor: player.color,
                                        backgroundColor: `${player.color}20`
                                    }}
                                >
                                    {player.animal}
                                </div>

                                <div>
                                    <p className="font-semibold">
                                        {player.name}
                                        {hostId === player.id && " 👑"}
                                    </p>
                                </div>

                            </div>

                            <span
                                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                    player.ready
                                        ? "bg-green-500/20 text-green-400 animate-[readyPop_0.2s_ease-out]"
                                        : "bg-gray-700 text-gray-400"
                                }`}
                            >
                                {player.ready ? "Ready" : "Not Ready"}
                            </span>

                        </div>

                    </div>
                ))}


               <button
                    onClick={toggleReady}
                    className={`mt-5 w-full rounded-xl border-2 px-5 py-4 font-bold text-lg transition active:translate-y-1 ${
                        currentPlayer?.ready
                            ? "border-[#4BAF7D] bg-[#70D6A3] text-[#171426] shadow-[0_4px_0_#4BAF7D] hover:brightness-110 active:shadow-none"
                            : "border-[#309F9B] bg-[#52D6D0] text-[#171426] shadow-[0_4px_0_#309F9B] hover:brightness-110 active:shadow-none"
                    }`}
                >
                    {currentPlayer?.ready ? "✓ Ready!" : "Not Ready"}
               </button>


                {hostId === socket.id && (
                    <button
                        onClick={startRace}
                        disabled={!canStartRace}
                        className={`mt-4 w-full rounded-xl border-2 px-5 py-4 text-lg font-bold transition ${
                            canStartRace
                                ? "border-[#7456D6] bg-[#9B7BFF] text-[#171426] shadow-[0_4px_0_#7456D6] hover:brightness-110 active:translate-y-1 active:shadow-none"
                                : "cursor-not-allowed border-[#39304D] bg-[#302A42] text-[#777086]"
                        }`}
                    >
                        {players.length < 2
                            ? "Waiting for Players..."
                            : !players.every((player) => player.ready)
                                ? "Waiting for Everyone..."
                                : "🏁 Start Race!"}
                    </button>
                )}
                            </div>
        )}
        
            
        </div>
    );
}

export default App;