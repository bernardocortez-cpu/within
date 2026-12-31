# Fontes e licenças (listas por país)

*In English: where each food in the country lists comes from, with its licence and required attribution. "Catálogo próprio Within" means Within's own values.*

Cada linha diz de onde vem: uma fonte aberta (com código do alimento) ou **Catálogo próprio Within**.

| Origem | Licença | Atribuição obrigatória | Onde obter |
|---|---|---|---|
| Ciqual 2025 (França) | CC BY 4.0 / Etalab 2.0 | "Anses. 2025. Ciqual French food composition table." | https://zenodo.org/records/17550133 |
| BLS 4.0 (Alemanha) | CC BY 4.0 | Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0 | https://blsdb.de/download |
| CoFID 2021 (Reino Unido) | Open Government Licence v3.0 | "Contains public sector information licensed under the Open Government Licence v3.0." McCance and Widdowson's Composition of Foods Integrated Dataset | https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid |
| Frida 5.5 (Dinamarca) | CC BY 4.0 | "© Food Data (http://frida.fooddata.dk), version 5.5", DTU National Food Institute | doi:10.11583/DTU.29500682 |
| Livsmedelsdatabasen (Suécia) | CC BY 4.0 | Citar a agência alimentar sueca, Livsmedelsverket | https://www.livsmedelsverket.se/en/about-us/open-data/food-composition-data/ |
| Catálogo próprio Within | nossa | — | ver abaixo |

## Outras fontes
- USDA FoodData Central: CC0 1.0. Não usada nas listas.
- Fineli (Finlândia): o registo da THL em avoindata.fi indica CC BY 4.0, mas o fineli.fi recusa acesso automático, por isso não foi usada. Pode ser descarregada à mão.
- Sem licença aberta confirmada: NutriData (Estónia), NutriDatabaze.cz (registo obrigatório e licença própria), OPKP (Eslovénia), pbd-online.sk. Não se encontrou tabela para a Letónia, Lituânia, Polónia, Hungria, Roménia e Bulgária.

## Países das listas
Frida e Livsmedelsdatabasen são usadas nas listas de alguns países; as licenças foram confirmadas.

## Catálogo próprio Within
- São valores nossos, feitos com apoio de IA a partir de receitas típicas. **Não são análises de laboratório, não vêm de uma tabela oficial** e não foram revistos por um nutricionista. Nunca devem ser apresentados como oficiais.
- A receita faz variar muito os valores.
- Não foram copiados valores de tabelas sem licença aberta (PortFIR, BEDCA, CREA, NEVO, menus de restaurantes).
- Em Portugal, quando o mesmo alimento está na tabela do INSA, a app mostra o valor do INSA.

## Como foram tratados os valores das fontes
- "sem dados": a fonte não publica o valor (ou publica-o como desconhecido ou entre parênteses no CoFID). "vestígios" e "<" vêm da fonte.
- Só arredondámos a 2 casas decimais (kcal e potássio à unidade).
- CoFID: o sal foi calculado a partir do sódio (sódio × 2,5); a fibra é a AOAC.
- As próprias fontes calculam ou imputam alguns valores; estão como foram publicados.
- A correspondência entre o nosso nome e o alimento da fonte está na coluna "Nome na fonte". Quando a fonte só tem uma versão (p. ex. industrial, "prepacked"), foi essa que ficou.

## Produtos embalados
Vêm da Open Food Facts em tempo real (ODbL). Não são copiados para estas listas.

## Acrescento de 30/12/2026
- Novos alimentos do dia a dia (Ciqual, BLS, CoFID; o código está em cada linha) e pratos típicos (Catálogo próprio Within), sempre no fim de cada país para os identificadores antigos não mudarem.
- O potássio de todos os pratos é calculado (ver abaixo).

## Valores que faltavam (30/12/2026)
- Alimento de tabela oficial sem um valor: veio do mesmo alimento noutra tabela já usada. A coluna "Origem" diz qual, por exemplo "Ciqual 2025; potássio: BLS 4.0, W424000". O resto da linha continua a ser da primeira tabela.
- Pratos nossos: o potássio foi calculado a partir de uma receita típica (gramas de cada ingrediente por 100 g de prato, com os valores das tabelas) e arredondado a 5 mg. É uma aproximação: as perdas na cozedura não foram medidas. As receitas estão feitas por nós, com apoio de IA.
- Ficam vazios, porque nenhuma das tabelas usadas tem um valor fiável: potássio do foie gras de pato e das rillettes (França) e fibra do trifle (Irlanda).
