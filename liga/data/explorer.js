/* Preserve the historical training archive and attribute newer tournament
   records individually. The supplementary snapshots contain regular fixtures. */
(() => {
  const historical = window.LIGA_DATA;
  const recent = window.LIGA_HOLDOUT;
  if (!recent) {
    window.LIGA_EXPLORER = historical;
    return;
  }
  const tournaments = [];
  const sourceByTournament = {};
  for (const snapshot of recent.sources) {
    const games = recent.matches.filter(
      (match) => match.tournament === snapshot.id,
    );
    const clubs = new Set(games.flatMap((match) => [match.home, match.away]));
    tournaments.push({
      id: snapshot.id,
      label: snapshot.label,
      year: +snapshot.id.slice(1),
      half: snapshot.id[0] === "A" ? "Apertura" : "Clausura",
      complete: true,
      rounds: Math.max(...games.map((game) => game.round)),
      clubCount: clubs.size,
      regularCount: games.length,
      playoffCount: 0,
    });
    sourceByTournament[snapshot.id] = {
      name: snapshot.attribution + " (" + snapshot.label + ")",
      url: snapshot.url,
      license: recent.license.name,
      licenseUrl: recent.license.url,
    };
  }
  window.LIGA_EXPLORER = {
    ...historical,
    tournaments: [...historical.tournaments, ...tournaments],
    matches: [...historical.matches, ...recent.matches],
    sourceByTournament,
  };
})();
