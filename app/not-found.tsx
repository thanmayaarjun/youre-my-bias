import { Brand, Desk } from "@/components/shell";
export default function NotFound() {
  return <main className="app"><Desk /><header className="bar"><Brand /></header>
    <section className="mid"><h1>nothing on this shelf.</h1><a className="btn" href="/">make a card</a></section></main>;
}
