"use client";
import { useEffect, useState } from "react";

/** Dev site only: says the crowd is made up, with a switch (players-network-sim.ts). */
export function SimBar() {
  const [off, setOff] = useState(false);
  useEffect(() => { setOff(/(?:^|;\s*)gm_sim=0(?:;|$)/.test(document.cookie)); }, []);
  return <div className="nf-sim" role="note">{off
    ? <>โหมดผู้ใช้ตัวอย่างปิดอยู่ · <a href="/api/network/sim?on=1">เปิดดูแบบมีผู้ใช้ 1,000 คน</a></>
    : <><b>ข้อมูลตัวอย่าง (เฉพาะเว็บ dev)</b><span className="nf-sim-more"> ผู้ใช้ 1,000 คน ทีม ประกาศ และรูปทั้งหมดเป็นข้อมูลสมมติ รูปสร้างด้วย AI</span> · <a href="/api/network/sim?on=0">ปิด</a></>}</div>;
}
