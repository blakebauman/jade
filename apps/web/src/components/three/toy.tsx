import { ToyMaterial } from "@jade/gloss";
import { extend } from "@react-three/fiber";

/** The glossy toy finish as a JSX material (`@jade/gloss`): `<ToyMat color="#d9734a" gloss={FINISH.wet} />`. */
export const ToyMat = extend(ToyMaterial);
