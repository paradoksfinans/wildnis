// ─── Social Reward ───
// Läuft das Spiel in der Social-Reward-App (iframe), meldet es gewonnene Kämpfe, besiegte Bosse,
// Level-Aufstiege, Erfolge und die Enden der Geschichte als Belohnungs-Anfragen. Wie viele SRC es dafür
// gibt, entscheidet allein der Server (Admin → Spiele → Belohnungsregeln).
// Wird das Spiel direkt geöffnet (GitHub Pages), ist sr.connected false und hier passiert nichts.
// Die Datei hängt sich an victory, gainXP, unlockAch und ending, ohne sie zu verändern.
(function () {
  if (typeof SocialReward === 'undefined') return;
  // Only accept the Social Reward host app (web, iOS, Android); the local dev host only when the game itself runs locally.
  const HOST_ORIGINS = ['https://play.socialrewardcoin.com', 'capacitor://localhost', 'https://localhost'].concat(/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? ['http://localhost:5173'] : []);
  let sr = null;
  const on = () => !!(sr && sr.connected);
  // eigene ID pro Durchgang, damit dieselbe Meldung (Neuladen, Netzfehler) nur einmal zählt
  const run = () => { if (!G) return 'x'; if (!G.srId) { G.srId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); markDirty(); } return G.srId; };
  function reward(rule, key, score) {
    if (!on()) return;
    sr.claimReward(rule, { key: ('w247-' + key).replace(/[^A-Za-z0-9_.:-]/g, '_').slice(0, 80), score })
      .then(r => { if (r.granted > 0 && !r.replayed) toast('🪙', '+' + r.granted + ' SRC', 'Social Reward', 'gold'); })
      .catch(() => { }); // Tageslimit, Abklingzeit usw. sind normal
  }
  let lastScoreAt = 0;
  function submit(force) {
    if (!on() || !G || (!force && Date.now() - lastScoreAt < 120000)) return;
    lastScoreAt = Date.now();
    try { sr.submitScore(score()).catch(() => { lastScoreAt = 0; }); } catch (e) { }
  }

  const origVictory = victory;
  victory = async function () {
    const id = C && C.id, boss = !!(C && C.E && C.E.boss), lv = C && C.e && C.e.lv;
    const r = await origVictory.apply(this, arguments);
    try {
      if (on() && G) {
        reward('battle_win', 'b-' + run() + '-' + G.stats.wins, lv);
        if (boss) reward('boss_defeated', 'boss-' + run() + '-' + id);
        submit(false);
      }
    } catch (e) { }
    return r;
  };

  const origXP = gainXP;
  gainXP = function () {
    const before = G ? G.lv : 0;
    const r = origXP.apply(this, arguments);
    try { if (on() && G) for (let l = before + 1; l <= G.lv; l++) reward('level_up', 'lv-' + run() + '-' + l, l); } catch (e) { }
    return r;
  };

  const origAch = unlockAch;
  unlockAch = function (id) {
    const had = !!M.ach[id];
    const r = origAch.apply(this, arguments);
    try { if (on() && !had && M.ach[id]) reward('achievement', 'a-' + id); } catch (e) { }
    return r;
  };

  const origEnding = ending;
  ending = function (k) {
    const r = origEnding.apply(this, arguments);
    try { if (on()) { reward('story_ending', 'end-' + k + '-' + (M.cycle || 0)); submit(true); } } catch (e) { }
    return r;
  };

  SocialReward.init({ timeout: 3000, hostOrigins: HOST_ORIGINS }).then(c => {
    sr = c;
    if (!on()) return;
    document.documentElement.classList.add('in-platform');
    sr.ready();
  });
})();
