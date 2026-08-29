import { useEffect, useRef, useState } from 'react';
import { BackroomsGame } from './game/Game';
import type { HudSnapshot } from './game/types';

const initialHud: HudSnapshot = {
  ready: false,
  started: false,
  pointerLocked: false,
  stamina: 100,
  battery: 100,
  pagesCollected: 0,
  totalPages: 8,
  hunterState: 'roam',
  chaseLevel: 0,
  objective: 'Loading the maze...',
  hint: 'Preparing systems...',
  gameOver: false,
  victory: false,
  warnings: [],
};

function meterColor(value: number) {
  if (value > 60) {
    return 'var(--ui-good)';
  }
  if (value > 25) {
    return 'var(--ui-warn)';
  }
  return 'var(--ui-danger)';
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<BackroomsGame | null>(null);
  const [hud, setHud] = useState(initialHud);

  useEffect(() => {
    if (!mountRef.current) {
      return undefined;
    }

    const game = new BackroomsGame(mountRef.current, setHud);
    gameRef.current = game;

    return () => {
      game.destroy();
      gameRef.current = null;
    };
  }, []);

  return (
    <div className="app-shell">
      <div ref={mountRef} className="viewport" />

      <div className="hud-layer">
        <div className="topbar">
          <div className="brand-block">
            <span className="eyebrow">M.E.G. Recovery Build</span>
            <h1>The Backrooms: Endless Reality</h1>
            <p>{hud.objective}</p>
          </div>

          <div className="stats-panel">
            <div className="stat">
              <span>Pages</span>
              <strong>
                {hud.pagesCollected}/{hud.totalPages}
              </strong>
            </div>
            <div className="stat">
              <span>Hunter</span>
              <strong>{hud.hunterState.toUpperCase()}</strong>
            </div>
          </div>
        </div>

        <div className="meters">
          <div className="meter-card">
            <span>Stamina</span>
            <div className="meter-track">
              <div
                className="meter-fill"
                style={{
                  width: `${hud.stamina}%`,
                  background: meterColor(hud.stamina),
                }}
              />
            </div>
          </div>

          <div className="meter-card">
            <span>Battery</span>
            <div className="meter-track">
              <div
                className="meter-fill"
                style={{
                  width: `${hud.battery}%`,
                  background: meterColor(hud.battery),
                }}
              />
            </div>
          </div>

          <div className="meter-card chase-card">
            <span>Tension</span>
            <div className="meter-track">
              <div
                className="meter-fill chase-fill"
                style={{ width: `${hud.chaseLevel * 100}%` }}
              />
            </div>
          </div>
        </div>

        <div className="bottom-strip">
          <div className="hint-card">{hud.hint}</div>
          <div className="control-card">
            <span>`WASD` move</span>
            <span>`Shift` sprint</span>
            <span>`F` flashlight</span>
            <span>Mouse look</span>
          </div>
        </div>

        {!hud.started && !hud.gameOver && !hud.victory && (
          <div className="overlay">
            <div className="panel">
              <span className="eyebrow">Backrooms Expedition</span>
              <h2>Recover all 8 pages before The Hunter corners you.</h2>
              <p>
                Smooth first-person movement, stamina burn, dynamic flashlight shadows,
                VHS post-processing, maze pathfinding AI, and swap-ready GLTF/PBR asset hooks
                are all wired in. Drop your production models into `public/assets/` when ready.
              </p>

              {hud.warnings.length > 0 && (
                <div className="warning-box">
                  <strong>Asset Warnings</strong>
                  <ul>
                    {hud.warnings.slice(0, 3).map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                type="button"
                className="primary-button"
                onClick={() => gameRef.current?.start()}
                disabled={!hud.ready}
              >
                {hud.ready ? 'Begin Descent' : 'Loading Systems...'}
              </button>
            </div>
          </div>
        )}

        {hud.started && !hud.pointerLocked && !hud.gameOver && !hud.victory && (
          <div className="overlay subtle">
            <div className="panel compact">
              <h2>Pointer Lock Released</h2>
              <p>Click below to re-enter the camera and continue the run.</p>
              <button
                type="button"
                className="primary-button"
                onClick={() => gameRef.current?.start()}
              >
                Resume Dive
              </button>
            </div>
          </div>
        )}

        {hud.gameOver && (
          <div className="overlay danger">
            <div className="panel">
              <span className="eyebrow">Run Failed</span>
              <h2>The Hunter found you.</h2>
              <p>
                The maze reshuffles on restart, preserving the full loop: explore, recover,
                evade, repeat.
              </p>
              <button
                type="button"
                className="primary-button"
                onClick={() => gameRef.current?.restart()}
              >
                Re-enter Level
              </button>
            </div>
          </div>
        )}

        {hud.victory && (
          <div className="overlay success">
            <div className="panel">
              <span className="eyebrow">Extraction Complete</span>
              <h2>You recovered every page.</h2>
              <p>
                Swap in your final `.glb` horror assets and PBR materials to push the atmosphere
                toward full production fidelity.
              </p>
              <button
                type="button"
                className="primary-button"
                onClick={() => gameRef.current?.restart()}
              >
                Run Another Descent
              </button>
            </div>
          </div>
        )}

        {hud.pointerLocked && <div className="crosshair" />}
      </div>
    </div>
  );
}
