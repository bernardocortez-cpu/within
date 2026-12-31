import { useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { goBack } from '@/lib/go-back';
import { randomUUID } from "expo-crypto";
import { useWellness } from "@/features/wellness/provider";
import { documentsOf, type WellnessDocument } from "@/features/wellness/model";
import { saveDocument, changeDocument } from "@/features/wellness/store";
import {
  RECIPE_BRAND,
  recipeFood,
  unknownNutrients,
  type Food,
} from "@/features/nutrition/model";
import { PrimaryAction } from "@/components/activity/ui";
import {
  ErrorText,
  Field,
  NumberField,
  SmallButton,
  WellnessScreen,
  ui as wellnessUiBase,
  useWellnessAction,
} from "@/components/wellness/ui";
import { useAppThemeStyles } from '@/theme/app-theme';
import { userMessage } from '@/lib/user-message';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    recipe: "Receita",
    loading: "A carregar…",
    notFound: "Receita não encontrada.",
    needName: "Dá um nome e indica as porções da receita.",
    editTitle: "Editar receita",
    createTitle: "Criar receita",
    name: "Nome da receita ou refeição",
    yields: "Quantas porções rende?",
    wholeRecipe: "As quantidades dos ingredientes correspondem à receita inteira. O diário usa os valores por porção.",
    fromMeal: (n: number) => n === 1 ? 'Vamos usar o alimento desta refeição como ingrediente.' : `Vamos usar os ${n} alimentos desta refeição como ingredientes.`,
    quantity: (unit: string) => `Quantidade · ${unit}`,
    portions: "porções",
    failed: "Não foi possível concluir. Tenta novamente.",
    remove: "Remover ingrediente",
    addIngredient: "Adicionar ingrediente +",
    save: "Guardar receita",
    createAndAdd: "Criar e adicionar ingredientes →",
    needPortions: "Indica quantas porções rende.",
  },
  en: {
    recipe: "Recipe",
    loading: "Loading…",
    notFound: "Recipe not found.",
    needName: "Give the recipe a name and enter its servings.",
    editTitle: "Edit recipe",
    createTitle: "Create recipe",
    name: "Recipe or meal name",
    yields: "How many servings does it make?",
    wholeRecipe: "Ingredient amounts are for the whole recipe. The diary uses the values per serving.",
    fromMeal: (n: number) => n === 1 ? 'We\'ll use the food in this meal as an ingredient.' : `We'll use the ${n} foods in this meal as ingredients.`,
    quantity: (unit: string) => `Amount · ${unit}`,
    portions: "servings",
    failed: "Couldn't finish. Try again.",
    remove: "Remove ingredient",
    addIngredient: "Add ingredient +",
    save: "Save recipe",
    createAndAdd: "Create and add ingredients →",
    needPortions: "Enter how many servings it makes.",
  },
  es: {
    recipe: "Receta",
    loading: "Cargando…",
    notFound: "Receta no encontrada.",
    needName: "Pon un nombre e indica las raciones de la receta.",
    editTitle: "Editar receta",
    createTitle: "Crear receta",
    name: "Nombre de la receta o comida",
    yields: "¿Cuántas raciones salen?",
    wholeRecipe: "Las cantidades de los ingredientes corresponden a la receta entera. El diario usa los valores por ración.",
    fromMeal: (n: number) => n === 1 ? 'Usaremos el alimento de esta comida como ingrediente.' : `Usaremos los ${n} alimentos de esta comida como ingredientes.`,
    quantity: (unit: string) => `Cantidad · ${unit}`,
    portions: "raciones",
    failed: "No se ha podido completar. Inténtalo de nuevo.",
    remove: "Quitar ingrediente",
    addIngredient: "Añadir ingrediente +",
    save: "Guardar receta",
    createAndAdd: "Crear y añadir ingredientes →",
    needPortions: "Indica cuántas raciones salen.",
  },
  fr: {
    recipe: "Recette",
    loading: "Chargement…",
    notFound: "Recette introuvable.",
    needName: "Donne un nom et indique les portions de la recette.",
    editTitle: "Modifier la recette",
    createTitle: "Créer une recette",
    name: "Nom de la recette ou du repas",
    yields: "Combien de portions donne-t-elle ?",
    wholeRecipe: "Les quantités des ingrédients correspondent à la recette entière. Le journal utilise les valeurs par portion.",
    fromMeal: (n: number) => n === 1 ? 'Nous allons utiliser l\'aliment de ce repas comme ingrédient.' : `Nous allons utiliser les ${n} aliments de ce repas comme ingrédients.`,
    quantity: (unit: string) => `Quantité · ${unit}`,
    portions: "portions",
    failed: "Impossible de terminer. Réessaie.",
    remove: "Retirer l'ingrédient",
    addIngredient: "Ajouter un ingrédient +",
    save: "Enregistrer la recette",
    createAndAdd: "Créer et ajouter des ingrédients →",
    needPortions: "Indique combien de portions elle donne.",
  },
  de: {
    recipe: "Rezept",
    loading: "Wird geladen…",
    notFound: "Rezept nicht gefunden.",
    needName: "Gib dem Rezept einen Namen und die Portionen an.",
    editTitle: "Rezept bearbeiten",
    createTitle: "Rezept erstellen",
    name: "Name des Rezepts oder der Mahlzeit",
    yields: "Wie viele Portionen ergibt es?",
    wholeRecipe: "Die Zutatenmengen gelten für das ganze Rezept. Das Tagebuch verwendet die Werte pro Portion.",
    fromMeal: (n: number) => n === 1 ? 'Wir verwenden das Lebensmittel dieser Mahlzeit als Zutat.' : `Wir verwenden die ${n} Lebensmittel dieser Mahlzeit als Zutaten.`,
    quantity: (unit: string) => `Menge · ${unit}`,
    portions: "Portionen",
    failed: "Das hat nicht geklappt. Versuch es noch einmal.",
    remove: "Zutat entfernen",
    addIngredient: "Zutat hinzufügen +",
    save: "Rezept speichern",
    createAndAdd: "Erstellen und Zutaten hinzufügen →",
    needPortions: "Gib an, wie viele Portionen es ergibt.",
  },
  it: {
    recipe: "Ricetta",
    loading: "Caricamento…",
    notFound: "Ricetta non trovata.",
    needName: "Dai un nome e indica le porzioni della ricetta.",
    editTitle: "Modifica ricetta",
    createTitle: "Crea ricetta",
    name: "Nome della ricetta o del pasto",
    yields: "Quante porzioni rende?",
    wholeRecipe: "Le quantità degli ingredienti si riferiscono alla ricetta intera. Il diario usa i valori per porzione.",
    fromMeal: (n: number) => n === 1 ? 'Useremo l\'alimento di questo pasto come ingrediente.' : `Useremo i ${n} alimenti di questo pasto come ingredienti.`,
    quantity: (unit: string) => `Quantità · ${unit}`,
    portions: "porzioni",
    failed: "Impossibile completare. Riprova.",
    remove: "Rimuovi ingrediente",
    addIngredient: "Aggiungi ingrediente +",
    save: "Salva ricetta",
    createAndAdd: "Crea e aggiungi ingredienti →",
    needPortions: "Indica quante porzioni rende.",
  },
});

export default function RecipeScreen() {
  const ui = useAppThemeStyles(wellnessUiBase);
  const params = useLocalSearchParams<{
      id?: string;
      date?: string;
      meal?: string;
    }>(),
    state = useWellness(),
    recipe = documentsOf(state.documents, "food").find(
      (d) => d.id === params.id,
    );
  return params.id && !recipe ? (
    <WellnessScreen title={s.recipe}>
      <Text style={ui.secondary}>
        {state.loading ? s.loading : s.notFound}
      </Text>
    </WellnessScreen>
  ) : (
    <RecipeForm key={params.id ?? "new"} recipe={recipe} params={params} />
  );
}
function RecipeForm({
  recipe,
  params,
}: {
  recipe?: WellnessDocument<"food">;
  params: { date?: string; meal?: string };
}) {
  const ui = useAppThemeStyles(wellnessUiBase);
  const state = useWellness(),
    action = useWellnessAction(),
    [name, setName] = useState(recipe?.data.name ?? ""),
    [portions, setPortions] = useState<number | null>(
      recipe?.data.recipePortions ?? 1,
    );
  const fromMeal = documentsOf(state.documents, "meal")
    .filter((d) => d.data.date === params.date && d.data.meal === params.meal)
    .map((d) => ({ food: d.data.food, amount: d.data.amount }));
  async function create(owner: string) {
    if (
      !name.trim() ||
      !portions ||
      !Number.isFinite(portions) ||
      portions <= 0
    )
      throw new Error(s.needName);
    const id = randomUUID(),
      food: Food = fromMeal.length
        ? recipeFood(id, name, fromMeal, portions)
        : {
            id,
            name: name.trim(),
            brand: RECIPE_BRAND,
            basis: "portion",
            basisAmount: 1,
            nutrients: unknownNutrients(),
            servingAmount: 1,
            servingLabel: "porção",
            source: "recipe",
            favorite: false,
            ingredients: [],
            recipePortions: portions,
          };
    const d = await saveDocument(owner, "food", food);
    router.replace({ pathname: "/nutrition/recipe", params: { id: d.id } });
  }
  return (
    <WellnessScreen title={recipe ? s.editTitle : s.createTitle}>
      <Field
        label={s.name}
        value={name}
        onChange={setName}
      />
      <NumberField
        label={s.yields}
        value={portions}
        onChange={setPortions}
      />
      <Text style={ui.secondary}>
        {s.wholeRecipe}
      </Text>
      {!recipe && fromMeal.length > 0 && (
        <Text style={ui.secondary}>
          {s.fromMeal(fromMeal.length)}
        </Text>
      )}
      {recipe?.data.ingredients?.map((ingredient, i) => (
        <View key={i} style={ui.card}>
          <Text style={ui.section}>{ingredient.food.name}</Text>
          <NumberField
            label={s.quantity(ingredient.food.basis === "portion" ? s.portions : ingredient.food.basis)}
            value={ingredient.amount}
            onChange={(amount) => {
              if (action.owner && amount !== null)
                void changeDocument(recipe.id, action.owner, "food", (r) =>
                  recipeFood(
                    r.id,
                    r.name,
                    (r.ingredients ?? []).map((v, j) =>
                      j === i ? { ...v, amount } : v,
                    ),
                    r.recipePortions ?? 1,
                  ),
                ).catch((e) => action.setError(userMessage(e, s.failed)));
            }}
          />
          {(recipe.data.ingredients?.length ?? 0) > 1 && (
            <SmallButton
              label={s.remove}
              onPress={() =>
                void action.run((owner) =>
                  changeDocument(recipe.id, owner, "food", (r) =>
                    recipeFood(
                      r.id,
                      r.name,
                      (r.ingredients ?? []).filter((_, j) => j !== i),
                      r.recipePortions ?? 1,
                    ),
                  ),
                )
              }
            />
          )}
        </View>
      ))}
      {recipe && (
        <SmallButton
          label={s.addIngredient}
          onPress={() =>
            router.push({
              pathname: "/nutrition/search",
              params: { recipeId: recipe.id },
            })
          }
        />
      )}
      <ErrorText text={action.error} />
      <PrimaryAction
        label={recipe ? s.save : s.createAndAdd}
        disabled={action.busy}
        onPress={() =>
          void action.run(async (owner) => {
            if (!recipe) {
              await create(owner);
              return;
            }
            if (!portions) throw new Error(s.needPortions);
            await changeDocument(recipe.id, owner, "food", (r) =>
              recipeFood(r.id, name, r.ingredients ?? [], portions),
            );
            goBack();
          })
        }
      />
    </WellnessScreen>
  );
}
