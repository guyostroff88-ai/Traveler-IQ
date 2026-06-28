const RAW_BANK = Array.isArray(window.PLACE_BANK) ? window.PLACE_BANK : [];
    const PLACE_BANK = RAW_BANK.filter(place => !place.type || place.type === "city");

    const levels = [
      { id: 1, name: "Level 1 — Warmup", difficulties: [1], rounds: 5, time: 12, passScore: 15000 },
      { id: 2, name: "Level 2 — Getting Started", difficulties: [1, 2], rounds: 5, time: 11, passScore: 18000 },
      { id: 3, name: "Level 3 — Traveler", difficulties: [2, 3], rounds: 5, time: 10, passScore: 21000 },
      { id: 4, name: "Level 4 — Explorer", difficulties: [3, 4], rounds: 5, time: 10, passScore: 24000 },
      { id: 5, name: "Level 5 — Serious Traveler", difficulties: [4, 5], rounds: 5, time: 9, passScore: 27000 },
      { id: 6, name: "Level 6 — Geography Brain", difficulties: [5, 6], rounds: 5, time: 9, passScore: 30000 },
      { id: 7, name: "Level 7 — Expert", difficulties: [6, 7], rounds: 5, time: 8, passScore: 33000 },
      { id: 8, name: "Level 8 — Elite Mode", difficulties: [7, 8], rounds: 5, time: 8, passScore: 0 }
    ];

    let gameQueue = [];
    let round = 0;
    let score = 0;
    let current;
    let currentLevel;
    let timeLeft = 10;
    let timerInterval;
    let acceptingGuess = false;
    let isPaused = false;
    let nextRoundTimeout;
    let roundResultTimeout;
    let autoContinueInterval;
    let totalDistance = 0;
    let bestGuessDistance = null;

    let levelScore = 0;
    let levelAccuracyPoints = 0;
    let levelSpeedBonus = 0;
    let levelDifficultyBonus = 0;
    let levelDistance = 0;
    let levelQuestions = 0;

    const home = document.getElementById("home");
    const game = document.getElementById("game");
    const finalScreen = document.getElementById("finalScreen");
    const levelScreen = document.getElementById("levelScreen");

    const startBtn = document.getElementById("startBtn");
    const playAgainBtn = document.getElementById("playAgainBtn");
    const continueBtn = document.getElementById("continueBtn");
    const restartBtn = document.getElementById("restartBtn");
    const pauseBtn = document.getElementById("pauseBtn");
    const pauseOverlay = document.getElementById("pauseOverlay");
    const resumeBtn = document.getElementById("resumeBtn");
    const quitBtn = document.getElementById("quitBtn");

    const map = document.getElementById("map");
    const roundFlash = document.getElementById("roundFlash");
    const target = document.getElementById("target");
    const timer = document.getElementById("timer");
    const timerBar = document.getElementById("timerBar");
    const scoreBox = document.getElementById("score");
    const roundBox = document.getElementById("roundBox");
    const result = document.getElementById("result");
    const levelBanner = document.getElementById("levelBanner");

    const levelTitle = document.getElementById("levelTitle");
    const levelStatus = document.getElementById("levelStatus");
    const levelBreakdown = document.getElementById("levelBreakdown");

    const finalScore = document.getElementById("finalScore");
    const finalRank = document.getElementById("finalRank");
    const finalDetails = document.getElementById("finalDetails");

    const roundResultOverlay = document.getElementById("roundResultOverlay");
    const roundGrade = document.getElementById("roundGrade");
    const roundPointsBox = document.getElementById("roundPoints");
    const roundDistance = document.getElementById("roundDistance");
    const roundTime = document.getElementById("roundTime");
    const roundBreakdown = document.getElementById("roundBreakdown");
    const roundContinueBtn = document.getElementById("roundContinueBtn");
    const autoContinueText = document.getElementById("autoContinueText");

    startBtn.onclick = startGame;
    playAgainBtn.onclick = startGame;
    continueBtn.onclick = continueToNextLevel;
    roundContinueBtn.onclick = continueAfterRoundResult;
    restartBtn.onclick = startGame;
    map.onclick = handleGuess;
    pauseBtn.onclick = pauseGame;
    resumeBtn.onclick = resumeGame;
    quitBtn.onclick = quitToHome;

    function startGame() {
      if (PLACE_BANK.length === 0) {
        alert("No cities loaded. Check city-bank.js.");
        return;
      }

      round = 0;
      score = 0;
      totalDistance = 0;
      bestGuessDistance = null;
      acceptingGuess = false;
      isPaused = false;
      gameQueue = buildGameQueue();
      resetLevelStats();

      clearInterval(timerInterval);
      clearTimeout(nextRoundTimeout);
      clearTimeout(roundResultTimeout);
      clearInterval(autoContinueInterval);
      clearDots();

      home.style.display = "none";
      finalScreen.style.display = "none";
      levelScreen.style.display = "none";
      game.style.display = "block";
      pauseOverlay.style.display = "none";
      roundResultOverlay.style.display = "none";

      nextRound();
    }

    function buildGameQueue() {
      let queue = [];
      let used = new Set();

      levels.forEach(level => {
        let pool = shuffle(PLACE_BANK.filter(place =>
          level.difficulties.includes(Number(place.difficulty)) &&
          !used.has(getPlaceKey(place))
        ));

        let selected = pool.slice(0, level.rounds);
        selected.forEach(place => used.add(getPlaceKey(place)));
        queue.push(...selected);
      });

      return queue;
    }

    function nextRound() {
      clearDots();
      clearInterval(timerInterval);
      clearTimeout(nextRoundTimeout);
      result.textContent = "";
      acceptingGuess = false;

      if (round > 0 && round % 5 === 0 && levelQuestions > 0) {
        showLevelSummary();
        return;
      }

      if (round >= gameQueue.length) {
        endGame();
        return;
      }

      current = gameQueue[round];
      currentLevel = levels.find(level => level.difficulties.includes(Number(current.difficulty))) || levels[7];

      round++;
      timeLeft = currentLevel.time;

      const displayName = getAnswerLabel(current);

      target.textContent = displayName;
      levelBanner.textContent = currentLevel.name;
      scoreBox.textContent = `Score: ${score}`;
      roundBox.textContent = `Round: ${round}/${gameQueue.length}`;
      timer.textContent = `${timeLeft}s`;

      resetTimerBar();
      showRoundFlash(displayName);

      setTimeout(() => {
        acceptingGuess = true;
        startTimer();
      }, 250);
    }

    function showLevelSummary() {
      const passed = currentLevel.id === 8 || levelScore >= currentLevel.passScore;
      const avgDistance = levelDistance / levelQuestions;
      const margin = levelScore - currentLevel.passScore;

      game.style.display = "none";
      levelScreen.style.display = "flex";

      levelTitle.textContent = `${currentLevel.name} Complete`;
      levelStatus.className = passed ? "pass" : "fail";
      levelStatus.textContent = passed ? "Passed" : "Game Over";

      levelBreakdown.innerHTML = `
        Distance points: ${levelAccuracyPoints}<br>
        Time bonus: ${levelSpeedBonus}<br>
        Difficulty bonus: ${levelDifficultyBonus}<br>
        <hr>
        Level score: ${levelScore}<br>
        Needed: ${currentLevel.id === 8 ? "Final level" : currentLevel.passScore}<br>
        ${currentLevel.id === 8 ? "" : passed ? `Passed by: ${margin}` : `Missed by: ${Math.abs(margin)}`}<br>
        Average miss distance: ${Math.round(avgDistance)} km
      `;

      continueBtn.style.display = passed ? "inline-block" : "none";
      restartBtn.style.display = passed ? "none" : "inline-block";
    }

    function continueToNextLevel() {
      resetLevelStats();
      levelScreen.style.display = "none";

      if (round >= gameQueue.length) {
        endGame();
      } else {
        game.style.display = "block";
        nextRound();
      }
    }

    function resetLevelStats() {
      levelScore = 0;
      levelAccuracyPoints = 0;
      levelSpeedBonus = 0;
      levelDifficultyBonus = 0;
      levelDistance = 0;
      levelQuestions = 0;
    }

    function showRoundFlash(text) {
      roundFlash.textContent = `Find: ${text}`;
      roundFlash.classList.add("show");

      setTimeout(() => {
        roundFlash.classList.remove("show");
      }, 700);
    }

    function resetTimerBar() {
      timerBar.style.transition = "none";
      timerBar.style.width = "100%";
      timerBar.offsetHeight;
      timerBar.style.transition = "width 1s linear";
    }

    function startTimer() {
      clearInterval(timerInterval);
      const maxTime = currentLevel.time;

      timerInterval = setInterval(() => {
        if (isPaused) return;

        timeLeft--;
        timer.textContent = `${timeLeft}s`;
        timerBar.style.width = `${(timeLeft / maxTime) * 100}%`;

        if (timeLeft <= 0) {
          acceptingGuess = false;
          clearInterval(timerInterval);
          timerBar.style.width = "0%";
          recordRound(0, 0, Number(current.difficulty) * 90, 20000);
          result.textContent = `Time's up. Correct: ${getAnswerLabel(current)}`;
          showAnswer();
          nextRoundTimeout = setTimeout(nextRound, 2100);
        }
      }, 1000);
    }

    function handleGuess(e) {
      if (isPaused || !acceptingGuess) return;

      acceptingGuess = false;
      clearInterval(timerInterval);

      const rect = map.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const guessedLon = (x / rect.width) * 360 - 180;
      const guessedLat = 90 - (y / rect.height) * 180;

      const distance = haversine(guessedLat, guessedLon, Number(current.lat), Number(current.lon));

      const difficulty = Number(current.difficulty) || 1;
      const accuracyPoints = Math.max(0, Math.round(5000 * Math.exp(-distance / 2200)));
      const speedBonus = timeLeft * 60;
      const difficultyBonus = difficulty * 90;
      const roundPoints = accuracyPoints + speedBonus + difficultyBonus;

      recordRound(accuracyPoints, speedBonus, difficultyBonus, distance);

      score += roundPoints;

      addDot(x, y, "guessDot");

scoreBox.textContent = `Score: ${score}`;
result.textContent = "Guess locked...";

setTimeout(() => {
  showAnswer();
  result.textContent = `${Math.round(distance)} km away · +${roundPoints} points · Correct: ${getAnswerLabel(current)}`;
}, 500);

nextRoundTimeout = setTimeout(() => {
  showRoundResult(distance, roundPoints, accuracyPoints, speedBonus, difficultyBonus);
}, 1500);
    }

    function recordRound(accuracy, speed, difficulty, distance) {
      const roundPoints = accuracy + speed + difficulty;

      totalDistance += distance;
      levelDistance += distance;
      levelQuestions++;

      if (bestGuessDistance === null || distance < bestGuessDistance) {
        bestGuessDistance = distance;
      }

      levelAccuracyPoints += accuracy;
      levelSpeedBonus += speed;
      levelDifficultyBonus += difficulty;
      levelScore += roundPoints;
    }


    function showRoundResult(distance, roundPoints, accuracyPoints, speedBonus, difficultyBonus) {
      let secondsLeft = 6;
      const timeUsed = currentLevel.time - timeLeft;
      const grade = getRoundGrade(distance);

      roundGrade.textContent = grade;
      roundPointsBox.textContent = `+${roundPoints} points`;
      roundDistance.textContent = `${Math.round(distance)} km`;
      roundTime.textContent = `${timeUsed.toFixed(1)}s`;

      roundBreakdown.innerHTML = `
        Accuracy points: ${accuracyPoints}<br>
        Speed bonus: ${speedBonus}<br>
        Difficulty bonus: ${difficultyBonus}<br>
        <hr>
        Total: ${roundPoints}
      `;

      autoContinueText.textContent = `Auto continues in ${secondsLeft}...`;
      roundResultOverlay.style.display = "flex";

      clearTimeout(roundResultTimeout);
      clearInterval(autoContinueInterval);
      clearTimeout(nextRoundTimeout);

      autoContinueInterval = setInterval(() => {
        secondsLeft--;
        autoContinueText.textContent = `Auto continues in ${secondsLeft}...`;

        if (secondsLeft <= 0) {
          clearInterval(autoContinueInterval);
        }
      }, 1000);

      roundResultTimeout = setTimeout(continueAfterRoundResult, 6000);
    }

    function continueAfterRoundResult() {
      clearTimeout(roundResultTimeout);
      clearInterval(autoContinueInterval);
      roundResultOverlay.style.display = "none";
      nextRound();
    }

    function getRoundGrade(distance) {
      if (distance <= 50) return "🟣 Perfect!";
      if (distance <= 250) return "🟢 Excellent!";
      if (distance <= 750) return "🔵 Great!";
      if (distance <= 1500) return "🟡 Good";
      if (distance <= 3000) return "🟠 Close...";
      return "🔴 Ouch...";
    }

    function pauseGame() {
      if (!current) return;
      isPaused = true;
      pauseOverlay.style.display = "flex";
    }

    function resumeGame() {
      isPaused = false;
      pauseOverlay.style.display = "none";
    }

    function quitToHome() {
      clearInterval(timerInterval);
      clearTimeout(nextRoundTimeout);
      clearTimeout(roundResultTimeout);
      clearInterval(autoContinueInterval);
      acceptingGuess = false;
      isPaused = false;

      game.style.display = "none";
      finalScreen.style.display = "none";
      levelScreen.style.display = "none";
      pauseOverlay.style.display = "none";
      roundResultOverlay.style.display = "none";
      roundFlash.classList.remove("show");
      home.style.display = "flex";
    }

    function getPlaceKey(place) {
      return `${place.name}|${place.country || ""}|${place.lat}|${place.lon}`;
    }

    function getAnswerLabel(place) {
      return place.country ? `${place.name}, ${place.country}` : place.name;
    }

    function showAnswer() {
      const pos = latLonToXY(Number(current.lat), Number(current.lon));
      addDot(pos.x, pos.y, "answerDot");
    }

    function latLonToXY(lat, lon) {
      const rect = map.getBoundingClientRect();
      return {
        x: ((lon + 180) / 360) * rect.width,
        y: ((90 - lat) / 180) * rect.height
      };
    }

    function addDot(x, y, id) {
  const old = document.getElementById(id);
  if (old) old.remove();

  const pin = document.createElement("div");
  pin.id = id;
  pin.className = "pin " + (id === "guessDot" ? "guessPin" : "answerPin");
  pin.style.left = x + "px";
  pin.style.top = y + "px";

  pin.innerHTML = `
    <svg viewBox="0 0 24 32">
      <path d="M12 0C5.8 0 1 4.8 1 10.8C1 19.2 12 32 12 32C12 32 23 19.2 23 10.8C23 4.8 18.2 0 12 0Z"></path>
      <circle cx="12" cy="10.8" r="4.2"></circle>
    </svg>
  `;

  map.appendChild(pin);
}

    function clearDots() {
      document.querySelectorAll("#guessDot, #answerDot").forEach(dot => dot.remove());
    }

    function shuffle(array) {
      const copy = [...array];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }

    function haversine(lat1, lon1, lat2, lon2) {
      const R = 6371;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) ** 2;

      return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    function toRad(deg) {
      return deg * Math.PI / 180;
    }

    function getRank(score) {
      if (score >= 190000) return "Globe Master";
      if (score >= 160000) return "World Explorer";
      if (score >= 125000) return "Frequent Flyer";
      if (score >= 90000) return "Backpacker";
      if (score >= 55000) return "Casual Traveler";
      return "Lost Tourist";
    }

    function endGame() {
      const avg = totalDistance / gameQueue.length;

      game.style.display = "none";
      levelScreen.style.display = "none";
      finalScreen.style.display = "flex";

      finalScore.textContent = `Travel IQ Score: ${score}`;
      finalRank.textContent = `Rank: ${getRank(score)}`;
      finalDetails.innerHTML = `
        Questions played: ${gameQueue.length}<br>
        Average miss distance: ${Math.round(avg)} km<br>
        Best guess: ${bestGuessDistance === null ? "N/A" : Math.round(bestGuessDistance) + " km"}
      `;
    }
