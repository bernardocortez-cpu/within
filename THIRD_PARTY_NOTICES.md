# Third-party notices

The MIT licence in `LICENSE` covers only the original code of Within. The items below keep their own terms.

## Code

The project started from the Expo template and includes ports of other MIT projects. Copyright lines:

- Expo template: Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)
- [react-hypnogram](https://github.com/CrazyBucket/react-hypnogram) (`src/features/sleep/hypnogram/`, `src/components/hypnogram-native.tsx`): Copyright (c) 2026 react-hypnogram contributors
- [react-gauges](https://github.com/joshtwc/react-gauges) (`src/components/body/linear-gauge.tsx`): Copyright (c) 2026 joshtwc

These three are under the MIT License:

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
> 
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
> 
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

npm dependencies keep the licences declared in their packages.

## Website

- [GSAP and ScrollTrigger](https://gsap.com) 3.15.1 (`website/src/lib/`), © GreenSock, under the [GSAP Standard License](https://gsap.com/standard-license). Not covered by the MIT licence.
- [Inter](https://rsms.me/inter/) (`website/src/font/`), © The Inter Project Authors, under the SIL Open Font License 1.1: `website/src/font/OFL.txt`.

## Exercise data and images (not open source)

The exercises and their pictures belong to RepDB and are under the RepDB Free Tier License (`docs/licenses/REPDB-FREE-TIER-LICENSE.md`), not under this project's licence. It allows them inside the app with attribution, and forbids publishing the dataset again. They are therefore not in this repository: `scripts/get-exercises.mjs` downloads them from RepDB's own release when the packages are installed, as agreed with RepDB. The Portuguese names in `src/features/strength/repdb-names-pt.json` are Within's own translation, published with RepDB's permission.

Exercise data by [RepDB](https://repdb.co)

## Food data

- Country lists (`docs/alimentos/`, `src/features/nutrition/country-foods.json`): sources, licences and required attributions are in `docs/alimentos/FONTES.md` (Ciqual, BLS, CoFID, Frida, Livsmedelsverket).
- Portuguese entries (`curated-foods.ts`): our own values, and values from Ciqual 2025 (Anses, CC BY 4.0), BLS 4.0 (Max Rubner-Institut, CC BY 4.0), [Matvaretabellen 2026](https://www.matvaretabellen.no) (Norwegian Food Safety Authority, CC BY 4.0), USDA beef cut tables and one published school menu (Instituto Politécnico de Santarém). Each entry names its source in the code.
- PortFIR/INSA entries (`portfir-foods.ts` and some in `curated-foods.ts`): values transcribed from the PortFIR/INSA Food Composition Table. Source: Tabela da Composição de Alimentos, Instituto Nacional de Saúde Doutor Ricardo Jorge, I. P. (INSA). These values are not covered by the MIT licence: name the source and check INSA's terms before you reuse them.
- Restaurant and menu entries: values published by the respective businesses; product names are their trademarks.
- Open Food Facts results are fetched at run time, under the ODbL.

## Images and trademarks

- `assets/images/brands/`, `assets/images/apple-health-icon.png` and `website/src/img/health.png` are trademarks of their owners and are not covered by the MIT licence.
- Map data © OpenStreetMap contributors, served by OpenFreeMap.
- The mascot, icon and wordmark were made for Within. They identify the app and are not covered by the MIT licence: use your own in a published fork.
- The background images are free images from other authors. They are not covered by the MIT licence.
