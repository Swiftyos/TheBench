// A way into the material library from the front page: a few of them, as they look close up.
import { IDS, MATERIALS, type MaterialId } from "../materials";
import { Swatch } from "./Materials";

const SOME: MaterialId[] = ["oak", "ply", "petg", "al", "carbon", "brass", "acrylic", "cork"];
export function Shelf({ open }: { open: (id: string | null) => void }) {
  return <section className="u-shelf"><h2>Materials</h2><p>{IDS.length} real ones: what each will hold, where to get it and what it takes to work it.</p>
    <ul>{SOME.map((id) => <li key={id}><button onClick={() => open(id)}><Swatch id={id} w={150} h={100} /><strong>{MATERIALS[id].name}</strong></button></li>)}</ul><button className="b-alt" onClick={() => open(null)}>See them all</button></section>;
}
