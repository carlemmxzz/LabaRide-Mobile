import { ShopsDesign } from "../../../src/design/UserScreens";
import { useWalkthroughTransition } from "../../../src/design/useWalkthroughTransition";

export default function ShopsScreen() {
  useWalkthroughTransition("shops");
  return <ShopsDesign />;
}
