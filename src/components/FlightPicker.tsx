"use client";

import { useEffect, useRef } from "react";
import { flightRoutes, type FlightRoute } from "@/utils/flightRoutes";
import AtlasIcon from "./AtlasIcon";
import { MountainPrint } from "./AtlasOrnaments";

export default function FlightPicker({ onPick, onClose }: {
  onPick: (route: FlightRoute) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog className="flight-picker" ref={ref} aria-label="选择实景航线"
    onCancel={onClose} onClick={event => { if (event.target === ref.current) onClose(); }}>
    <section>
      <header>御龙飞行<button type="button" aria-label="关闭航线" onClick={onClose}><AtlasIcon name="x" /></button></header>
      {flightRoutes.map(route =>
        <button key={route.id} type="button" data-route={route.id} onClick={() => onPick(route)}>
          <span><MountainPrint /></span>
          <strong>{route.title}</strong><em>{route.weather}</em>
          <small>{route.stops.map(stop => stop.name).join(" · ")}</small>
          <AtlasIcon name="next" />
        </button>)}
      <p>选择航线起飞，途中可随时切换手动御龙。</p>
    </section>
  </dialog>;
}
