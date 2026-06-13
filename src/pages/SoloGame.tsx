import { useState } from "react";
import type { Move, Round, RoundResult } from "../types.ts";
import {
    determineWinner, pointsForResult, randomMove,
    invertResult, randomPrediction, predictionBonus, victoryPoints,
    appendGame,
} from "../utils.ts";

const MOVE_EMOJI: Record<Move, string> = { rock: "✊", paper: "✋", scissors: "✂️" };
const RESULT_TEXT: Record<RoundResult, string> = { win: "You win!", loss: "You lose!", draw: "Draw!" };
const PREDICTION_TEXT: Record<RoundResult, string> = { win: "I'll win", loss: "I'll lose", draw: "Draw" };
const TARGET = 10;

function roundPoints(round: Round) {
    const playerActual = round.result;
    const cpuActual = invertResult(round.result);
    return {
        playerVictory: victoryPoints(playerActual),
        playerBonus: predictionBonus(round.playerPrediction!, playerActual),
        cpuVictory: victoryPoints(cpuActual),
        cpuBonus: predictionBonus(round.opponentPrediction!, cpuActual),
    };
}

export default function SoloGame({ account, onDone }: {
    account: { address: string };
    onDone: () => void;
}) {
    const [rounds, setRounds] = useState<Round[]>([]);
    const [prediction, setPrediction] = useState<RoundResult | null>(null);
    const [currentRound, setCurrentRound] = useState<Round | null>(null);
    const [gameOver, setGameOver] = useState(false);
    const [saved, setSaved] = useState(false);

    // Point breakdown per side: victories, win/loss calls, draw calls
    const breakdown = rounds.reduce((acc, r) => {
        const p = roundPoints(r);
        acc.you.victory += p.playerVictory;
        if (p.playerBonus === 2) acc.you.drawCall += 2;
        else acc.you.call += p.playerBonus;
        acc.cpu.victory += p.cpuVictory;
        if (p.cpuBonus === 2) acc.cpu.drawCall += 2;
        else acc.cpu.call += p.cpuBonus;
        return acc;
    }, { you: { victory: 0, call: 0, drawCall: 0 }, cpu: { victory: 0, call: 0, drawCall: 0 } });

    const playerScore = breakdown.you.victory + breakdown.you.call + breakdown.you.drawCall;
    const cpuScore = breakdown.cpu.victory + breakdown.cpu.call + breakdown.cpu.drawCall;
    const roundNumber = rounds.length + 1;

    const overallResult: RoundResult = playerScore > cpuScore ? "win" : cpuScore > playerScore ? "loss" : "draw";
    const pts = pointsForResult(overallResult);

    const pickMove = (move: Move) => {
        if (currentRound || gameOver || !prediction) return;

        const opponentMove = randomMove();
        const result = determineWinner(move, opponentMove);
        const round: Round = {
            playerMove: move,
            opponentMove,
            result,
            playerPrediction: prediction,
            opponentPrediction: randomPrediction(),
        };
        const p = roundPoints(round);
        round.playerPoints = p.playerVictory + p.playerBonus;
        round.opponentPoints = p.cpuVictory + p.cpuBonus;

        setCurrentRound(round);
        setPrediction(null);

        setTimeout(() => {
            const newRounds = [...rounds, round];
            setRounds(newRounds);
            setCurrentRound(null);

            const you = newRounds.reduce((s, r) => s + (r.playerPoints ?? 0), 0);
            const cpu = newRounds.reduce((s, r) => s + (r.opponentPoints ?? 0), 0);

            // First to 10 wins; if both cross 10 in the same round, play on until someone leads
            if ((you >= TARGET || cpu >= TARGET) && you !== cpu) {
                setGameOver(true);
                const finalResult: RoundResult = you > cpu ? "win" : "loss";
                const finalPts = pointsForResult(finalResult);
                appendGame(account.address, {
                    rounds: newRounds,
                    result: finalResult,
                    pointsChange: finalPts,
                    timestamp: Math.floor(Date.now() / 1000),
                });
                setSaved(true);
            }
        }, 1500);
    };

    const current = currentRound ? roundPoints(currentRound) : null;

    return (
        <div className="game-page">
            <h2>Solo &mdash; first to {TARGET} points</h2>

            {!gameOver && !currentRound && (
                <>
                    <div className="predict-label">Round {roundNumber} &mdash; call it before you throw:</div>
                    <div className="predict-picker">
                        {(["win", "draw", "loss"] as RoundResult[]).map(r => (
                            <button
                                key={r}
                                className={`predict-btn ${r} ${prediction === r ? "selected" : ""}`}
                                onClick={() => setPrediction(r)}
                            >
                                {PREDICTION_TEXT[r]}
                                <span className="predict-bonus">{r === "draw" ? "+2" : "+1"}</span>
                            </button>
                        ))}
                    </div>

                    <div className="move-picker">
                        {(["rock", "paper", "scissors"] as Move[]).map(m => (
                            <div key={m}>
                                <button
                                    className="move-btn"
                                    disabled={!prediction}
                                    onClick={() => pickMove(m)}
                                >
                                    {MOVE_EMOJI[m]}
                                </button>
                                <div className="move-label">{m}</div>
                            </div>
                        ))}
                    </div>
                    {!prediction && <div className="status">Pick a prediction to unlock your move</div>}
                </>
            )}

            {currentRound && current && (
                <div className="round-result">
                    <div className="round-result-moves">
                        <span>{MOVE_EMOJI[currentRound.playerMove]}</span>
                        <span className="round-result-vs">VS</span>
                        <span>{MOVE_EMOJI[currentRound.opponentMove]}</span>
                    </div>
                    <div className={`round-result-text ${currentRound.result}`}>
                        {RESULT_TEXT[currentRound.result]}
                    </div>
                    <div className="round-points">
                        <span>
                            You:
                            {current.playerVictory > 0 && <span className="pt pt-victory">+{current.playerVictory} victory</span>}
                            {current.playerBonus === 1 && <span className="pt pt-call">+1 call</span>}
                            {current.playerBonus === 2 && <span className="pt pt-drawcall">+2 draw call</span>}
                            {current.playerVictory + current.playerBonus === 0 && <span className="pt pt-zero">+0</span>}
                        </span>
                        <span>
                            CPU:
                            {current.cpuVictory > 0 && <span className="pt pt-victory">+{current.cpuVictory} victory</span>}
                            {current.cpuBonus === 1 && <span className="pt pt-call">+1 call</span>}
                            {current.cpuBonus === 2 && <span className="pt pt-drawcall">+2 draw call</span>}
                            {current.cpuVictory + current.cpuBonus === 0 && <span className="pt pt-zero">+0</span>}
                        </span>
                    </div>
                    <div className="round-predictions">
                        You called &ldquo;{PREDICTION_TEXT[currentRound.playerPrediction!].toLowerCase()}&rdquo;
                        &middot; CPU called &ldquo;{PREDICTION_TEXT[currentRound.opponentPrediction!].toLowerCase()}&rdquo; for itself
                    </div>
                </div>
            )}

            {gameOver && (
                <div className="round-result">
                    <div className={`round-result-text ${overallResult}`} style={{ fontSize: 24, marginBottom: 8 }}>
                        {overallResult === "win" ? "You won the match!" : "You lost the match!"}
                    </div>
                    <div style={{ fontSize: 14, color: "var(--text2)", marginBottom: 16 }}>
                        {playerScore} - {cpuScore} ({pts > 0 ? `+${pts}` : pts} pts)
                    </div>

                    <div className="history-card-rounds" style={{ justifyContent: "center", marginBottom: 16 }}>
                        {rounds.map((r, i) => (
                            <span key={i} className="round-badge">
                                {MOVE_EMOJI[r.playerMove]} vs {MOVE_EMOJI[r.opponentMove]}
                            </span>
                        ))}
                    </div>

                    {saved && <div className="status" style={{ color: "var(--success)" }}>Saved to local storage</div>}

                    <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                        <button className="btn btn-primary" onClick={onDone}>
                            Home
                        </button>
                    </div>
                </div>
            )}

            {/* Score lives below the playing field */}
            <table className="score-table">
                <thead>
                    <tr>
                        <th></th>
                        <th className="pt-victory">Victories</th>
                        <th className="pt-call">Calls</th>
                        <th className="pt-drawcall">Draw calls</th>
                        <th>Total</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>You</td>
                        <td className="pt-victory">{breakdown.you.victory}</td>
                        <td className="pt-call">{breakdown.you.call}</td>
                        <td className="pt-drawcall">{breakdown.you.drawCall}</td>
                        <td className="score-total">{playerScore}</td>
                    </tr>
                    <tr>
                        <td>CPU</td>
                        <td className="pt-victory">{breakdown.cpu.victory}</td>
                        <td className="pt-call">{breakdown.cpu.call}</td>
                        <td className="pt-drawcall">{breakdown.cpu.drawCall}</td>
                        <td className="score-total">{cpuScore}</td>
                    </tr>
                </tbody>
            </table>
            <div className="score-legend">
                <span><i className="dot dot-victory" /> +1 per round won</span>
                <span><i className="dot dot-call" /> +1 correct win/lose call</span>
                <span><i className="dot dot-drawcall" /> +2 correct draw call</span>
            </div>
        </div>
    );
}
