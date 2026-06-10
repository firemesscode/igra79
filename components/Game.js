'use client';

import { useEffect, useRef } from 'react';
import { initGame } from '../lib/engine';

export default function Game() {
  const mountRef = useRef(null);
  const apiRef = useRef(null);

  useEffect(() => {
    if (!mountRef.current) return;
    const api = initGame(mountRef.current);
    apiRef.current = api;
    return () => {
      api.dispose();
      apiRef.current = null;
    };
  }, []);

  const start = () => apiRef.current && apiRef.current.start();

  return (
    <>
      <div id="game" ref={mountRef} />

      <div id="hud" className="hidden">
        <div id="grain" />
        <div id="scanlines" />
        <div id="vignette" />
        <div id="danger" />
        <div id="crosshair" />
        <div id="objective" />
        <div id="toast" />
        <div id="stamina-wrap"><div id="stamina" /></div>
      </div>

      <div id="menu" className="overlay">
        <h1>BACKROOMS</h1>
        <div className="sub">УРОВЕНЬ 0 — «ЛОББИ»</div>
        <div className="story">
          Ты провалился сквозь реальность и оказался в бесконечных жёлтых коридорах.
          Запах мокрого ковра, гудение люминесцентных ламп, и ощущение, что ты здесь не один…<br /><br />
          Найди <b>8 бутылок миндальной воды</b>, чтобы открыть выход, и доберись до <b>двери</b>.
          Если услышишь шаги — беги. Оно не любит, когда на него смотрят.
        </div>
        <div className="controls">
          <b>WASD</b> — движение | <b>SHIFT</b> — бег | <b>МЫШЬ</b> — осмотр | <b>E</b> — подобрать / открыть | <b>F</b> — фонарик
        </div>
        <button className="start" onClick={start}>ВОЙТИ</button>
      </div>

      <div id="dead" className="overlay hidden">
        <h1 className="deathtitle">ОНО НАШЛО ТЕБЯ</h1>
        <div className="story" id="dead-text" />
        <button className="start" onClick={start}>ЕЩЁ РАЗ</button>
      </div>

      <div id="win" className="overlay hidden">
        <h1 className="wintitle">ТЫ ВЫБРАЛСЯ</h1>
        <div className="story" id="win-text" />
        <button className="start" onClick={start}>СНОВА ВНИЗ</button>
      </div>
    </>
  );
}
