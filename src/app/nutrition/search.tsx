import * as Linking from "expo-linking";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { goBack } from '@/lib/go-back';
import Ionicons from "@expo/vector-icons/Ionicons";
import { useWellness } from "@/features/wellness/provider";
import { documentsOf } from "@/features/wellness/model";
import { foodProvider, suggestFoods } from "@/features/nutrition/foods";
import { usualFoods } from "@/features/nutrition/habits";
import { prefixMatches } from "@/features/nutrition/search-ranking";
import { refreshKnownFood } from "@/features/nutrition/openfoodfacts";
import { rememberFood } from "@/features/nutrition/service";
import {
  brandLabel,
  formatNutrient,
  MEALS,
  type Food,
  type Meal,
} from "@/features/nutrition/model";
import { ErrorText, useWellnessAction } from "@/components/wellness/ui";
import { appTheme as theme, useAppTheme, useAppThemeStyles, softButton, inputText, softPrimary } from "@/theme/app-theme";
import { userMessage } from '@/lib/user-message';
import { s } from '@/components/nutrition/search.strings';
import { dayKey } from "@/lib/day-key";

type SearchTab = "history" | "search";

function SearchingText() {
  const styles = useAppThemeStyles(baseStyles);
  const [progress] = useState(() => new Animated.Value(0));
  const message = s.searching;
  useEffect(() => {
    const animation = Animated.loop(Animated.timing(progress, {
      toValue: 1,
      duration: 1900,
      easing: Easing.linear,
      useNativeDriver: true,
    }));
    animation.start();
    return () => animation.stop();
  }, [progress]);
  return (
    <View accessible accessibilityLabel={message} style={styles.searchingText}>
      {Array.from(message).map((letter, index) => {
        const midpoint = (index + 2) / (message.length + 4);
        const opacity = progress.interpolate({
          inputRange: [0, Math.max(0.001, midpoint - 0.12), midpoint, Math.min(0.999, midpoint + 0.12), 1],
          outputRange: [0, 0, 1, 0, 0],
          extrapolate: "clamp",
        });
        return (
          <View key={index}>
            <Text style={styles.searchingBase}>{letter}</Text>
            <Animated.Text style={[styles.searchingHighlight, { opacity }]}>{letter}</Animated.Text>
          </View>
        );
      })}
    </View>
  );
}

export default function FoodSearch() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const params = useLocalSearchParams<{
    date?: string;
    meal?: string;
    recipeId?: string;
  }>();
  const initialMeal =
    params.meal && params.meal in MEALS ? (params.meal as Meal) : "snacks";
  const state = useWellness();
  const action = useWellnessAction();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<SearchTab>("search");
  const [meal, setMeal] = useState<Meal>(initialMeal);
  const [results, setResults] = useState<Food[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [openingFoodId, setOpeningFoodId] = useState<string | null>(null);
  const [searchError, setSearchError] = useState("");
  const request = useRef(0);
  const foods = documentsOf(state.documents, "food")
    .map((d) => refreshKnownFood(d.data))
    .filter((food) => ["openfoodfacts", "manual", "recipe", "restaurant", "portfir", "curated"].includes(food.source));
  const entries = documentsOf(state.documents, "meal");
  const normalized = query.trim().toLocaleLowerCase("pt-PT");
  const recentIds = [
    ...new Set(
      [...entries]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((entry) => entry.data.food.id),
    ),
  ];
  // Until the search is sent, the list suggests what the person usually eats and what their country eats.
  const usual = usualFoods(entries.map((entry) => entry.data), meal)
    .map((food) => foods.find((item) => item.id === food.id) ?? refreshKnownFood(food));
  const matches = searched
    ? [...prefixMatches(query, usual, (food) => [`${food.name} ${food.brand}`]), ...results]
    : suggestFoods(query, usual);
  const listedFoods =
    tab === "search"
      ? matches
          .filter((food, index) => matches.findIndex((other) => other.id === food.id) === index)
          .map((food) => {
            const saved = foods.find((item) => item.id === food.id);
            const refreshed = results.find((item) => item.id === food.id) ?? food;
            return saved ? { ...refreshed, favorite: saved.favorite } : refreshed;
          })
      : foods
          .filter(
            (food) =>
              food.source !== "recipe" &&
              (recentIds.includes(food.id) || food.favorite),
          )
          .sort((a, b) => recentIds.indexOf(a.id) - recentIds.indexOf(b.id));
  // Keep the catalog's relevance-ranked results: they may match the search
  // across several fields without containing the entire query in the name.
  const visibleFoods =
    tab === "search"
      ? listedFoods
      : listedFoods.filter(
          (food) =>
            !normalized ||
            `${food.name} ${food.brand}`
              .toLocaleLowerCase("pt-PT")
              .includes(normalized),
        );

  async function search() {
    if (query.trim().length < 2) return;
    const version = ++request.current;
    setTab("search");
    setSearched(true);
    setSearching(true);
    setSearchError("");
    setResults([]);
    try {
      const found = await foodProvider.search(query);
      if (request.current === version) setResults(found);
    } catch (error) {
      if (request.current === version)
        setSearchError(
          userMessage(error, s.searchFailed),
        );
    } finally {
      if (request.current === version) setSearching(false);
    }
  }

  function choose(food: Food) {
    if (openingFoodId || action.busy) return;
    if (!action.owner) {
      action.setError(s.signIn);
      return;
    }
    setOpeningFoodId(food.id);
    void action.run(async (owner) => {
      const completeFood = await foodProvider.details(food);
      const document = await rememberFood(owner, completeFood);
      router.push({
        pathname: "/nutrition/add",
        params: {
          foodId: document.id,
          date: params.date ?? dayKey(),
          meal,
          recipeId: params.recipeId,
        },
      });
    }).finally(() => setOpeningFoodId(null));
  }

  /** What was found or still being searched is about the text before. */
  function changeQuery(value: string) {
    request.current += 1;
    setSearching(false);
    setQuery(value);
    setSearched(false);
    setResults([]);
    setSearchError("");
  }

  function chooseMeal() {
    Alert.alert(
      s.chooseMeal,
      undefined,
      [
        ...(Object.entries(MEALS) as [Meal, string][]).map(([id, label]) => ({
          text: label,
          onPress: () => setMeal(id),
        })),
        { text: s.cancel, style: "cancel" },
      ],
    );
  }

  const tabs: {
    id: SearchTab;
    label: string;
    icon: "time-outline" | "search-outline";
  }[] = [
    { id: "history", label: s.history, icon: "time-outline" },
    { id: "search", label: s.foodSearch, icon: "search-outline" },
  ];

  return (
    <SafeAreaView style={styles.root} edges={["top", "left", "right"]}>
      <StatusBar barStyle={theme.statusBar === 'dark' ? 'dark-content' : 'light-content'} />
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={s.closeSearch}
          onPress={() => goBack()}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}
        >
          <Ionicons name="close-outline" size={28} color={theme.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={s.mealButton(MEALS[meal])}
          onPress={chooseMeal}
          style={styles.mealPicker}
        >
          <Text numberOfLines={1} style={styles.mealTitle}>
            {MEALS[meal]}
          </Text>
          <Ionicons name="chevron-down" size={15} color={theme.text} />
        </Pressable>
        <View style={styles.headerSpace} />
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={24} color={theme.text} />
        <TextInput
          accessibilityLabel={s.searchFoods}
          autoCapitalize="none"
          autoCorrect={false}
          value={query}
          onChangeText={changeQuery}
          onSubmitEditing={() => void search()}
          placeholder={s.searchFoods}
          placeholderTextColor={theme.placeholder}
          returnKeyType="search"
          style={styles.searchInput}
        />
        {!!query && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={s.clear}
            onPress={() => changeQuery("")}
            hitSlop={8}
          >
            <Ionicons
              name="close-circle-outline"
              size={24}
              color={theme.secondaryText}
            />
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={s.searchCatalogue}
          accessibilityState={{ disabled: query.trim().length < 2 || searching }}
          disabled={query.trim().length < 2 || searching}
          onPress={() => void search()}
          style={({ pressed }) => [
            styles.searchAction,
            (pressed || searching) && styles.pressed,
          ]}
        >
          <Ionicons
            name={searching ? "hourglass-outline" : "arrow-up"}
            size={22}
            color={theme.onPrimary}
          />
        </Pressable>
      </View>

      <View style={styles.tabs}>
        {tabs.map((item) => {
          const selected = item.id === tab;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected }}
              onPress={() => setTab(item.id)}
              style={styles.tab}
            >
              <Ionicons
                name={item.icon}
                size={22}
                color={selected ? theme.text : theme.secondaryText}
              />
              <Text
                numberOfLines={1}
                style={[styles.tabLabel, selected && styles.tabLabelSelected]}
              >
                {item.label}
              </Text>
              <View style={[styles.tabLine, selected && styles.tabLineSelected]} />
            </Pressable>
          );
        })}
      </View>

      {tab === "search" && searching ? (
        <View style={styles.searchingCenter}>
          <SearchingText />
        </View>
      ) : (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.results}
      >
        <View style={styles.resultsHeading}>
          <Ionicons
            name={tab === "history" ? "time-outline" : "search-outline"}
            size={21}
            color={theme.secondaryText}
          />
          <Text style={styles.resultsTitle}>
            {tab === "history" ? s.history : s.results}
          </Text>
        </View>

        {tab === "search" && visibleFoods.length > 0 && !!searchError && (
          <View style={styles.searchStatus}>
            <Text style={styles.searchStatusText}>{searchError}</Text>
          </View>
        )}

        {visibleFoods.map((food) => {
          const displayAmount = food.basis === "portion"
            ? food.servingAmount ?? food.basisAmount
            : 100;
          const metricServing = food.basis === "portion"
            ? food.servingLabel.match(/^1\s+[^()]+\(\s*(\d+(?:[.,]\d+)?)\s*(g|ml)\s*\)/i)
            : null;
          const serving = food.basis === "portion"
            ? `${formatNutrient(displayAmount, 2)} ${displayAmount === 1 ? s.portion : s.portions}${metricServing ? ` (${metricServing[1]} ${metricServing[2].toLowerCase()})` : ""}`
            : `${formatNutrient(displayAmount, 2)} ${food.basis}`;
          const servingKcal =
            food.nutrients.kcal === null
              ? null
              : (food.nutrients.kcal * displayAmount) / food.basisAmount;
          const hasIncompleteMacros = [
            food.nutrients.kcal,
            food.nutrients.protein,
            food.nutrients.carbs,
            food.nutrients.fat,
          ].some((value) => value === null);
          return (
            <Pressable
              key={food.id}
              accessibilityRole="button"
              accessibilityLabel={`${food.name}${food.brand ? `, ${brandLabel(food.brand)}` : ""}, ${serving}, ${s.kcalSpoken(formatNutrient(servingKcal))}${hasIncompleteMacros ? s.partialSpoken : ""}`}
              accessibilityState={{ disabled: openingFoodId !== null }}
              disabled={openingFoodId !== null}
              onPress={() => choose(food)}
              style={({ pressed }) => [styles.foodRow, pressed && styles.pressed]}
            >
              <View style={styles.foodCopy}>
                <Text numberOfLines={2} style={styles.foodName}>
                  {food.name}
                  {food.brand &&
                  !food.name
                    .toLocaleLowerCase("pt-PT")
                    .includes(food.brand.toLocaleLowerCase("pt-PT"))
                    ? ` (${brandLabel(food.brand)})`
                    : ""}
                </Text>
                <View style={styles.foodMeta}>
                  <Text numberOfLines={1} style={styles.serving}>
                    {serving}
                  </Text>
                  <Text style={styles.metaText}>
                    {formatNutrient(servingKcal)} kcal
                    {hasIncompleteMacros ? s.partial : ""}
                  </Text>
                </View>
              </View>
              <View style={styles.addFoodButton}>
                {openingFoodId === food.id ? (
                  <ActivityIndicator size="small" color={theme.onPrimary} />
                ) : (
                  <Ionicons name="add" size={23} color={theme.onPrimary} />
                )}
              </View>
            </Pressable>
          );
        })}

        {tab === "search" && !query.trim() && !visibleFoods.length && (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {s.intro}
            </Text>
          </View>
        )}
        {tab === "search" && query.trim().length > 0 && !visibleFoods.length && (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {searchError ||
                  (searched
                    ? s.noResults
                    : s.tapArrow)}
            </Text>
          </View>
        )}
        {tab !== "search" && !visibleFoods.length && (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {s.historyEmpty}
            </Text>
          </View>
        )}
        {tab === "search" && results.length > 0 && (
          <View style={styles.sources}>
            {results.some((food) => food.source === "openfoodfacts") && (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={s.offLicence}
                onPress={() => void Linking.openURL("https://world.openfoodfacts.org")}
                style={({ pressed }) => [styles.sourceLink, pressed && styles.pressed]}
              >
                <Text style={styles.sourceText}>{s.offData}</Text>
                <Ionicons name="open-outline" size={14} color={theme.secondaryText} />
              </Pressable>
            )}
            {results.some((food) => food.source === "curated") && (
              <Text style={styles.sourceText}>{s.ownCatalogue}</Text>
            )}
            {results.some((food) => food.source === "portfir") && (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={s.portfirLabel}
                onPress={() => void Linking.openURL("https://portfir.insa.min-saude.pt/pt/versoes-e-atualizacoes/")}
                style={({ pressed }) => [styles.sourceLink, pressed && styles.pressed]}
              >
                <Text style={styles.sourceText}>{s.basics}</Text>
                <Ionicons name="open-outline" size={14} color={theme.secondaryText} />
              </Pressable>
            )}
          </View>
        )}
        <ErrorText text={action.error || state.error} />
      </ScrollView>
      )}
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  header: {
    height: 78,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  close: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  mealPicker: {
    position: "absolute",
    left: 78,
    right: 78,
    top: 0,
    height: 78,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  mealTitle: {
    color: theme.text,
    fontSize: 17,
    fontWeight: "600",
    letterSpacing: -0.35,
  },
  headerSpace: { width: 48, height: 48 },
  searchBox: {
    minHeight: 58,
    marginHorizontal: 20,
    paddingHorizontal: 17,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    ...softButton,
    borderRadius: 30,
    backgroundColor: "#FFFFFF",
  },
  searchInput: { ...inputText,
    flex: 1,
    minWidth: 0,
    paddingVertical: 12,
    color: theme.text,
    fontSize: 17,
  },
  searchAction: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: theme.primary,
    ...softPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  addFoodButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: theme.primary,
    ...softPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  tabs: {
    minHeight: 80,
    marginTop: 12,
    flexDirection: "row",
    alignItems: "stretch",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#C8CCD5",
  },
  tab: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  tabLabel: { color: theme.secondaryText, fontSize: 11, fontWeight: "500" },
  tabLabelSelected: { color: theme.text, fontSize: 12 },
  tabLine: {
    position: "absolute",
    left: 8,
    right: 8,
    bottom: 0,
    height: 3,
    borderRadius: 3,
  },
  tabLineSelected: { backgroundColor: theme.text },
  results: { paddingHorizontal: 20, paddingBottom: 36 },
  resultsHeading: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  resultsTitle: { flex: 1, color: theme.text, fontSize: 16, fontWeight: "500" },
  foodRow: {
    minHeight: 78,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#C8CCD5",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  foodCopy: { flex: 1, minWidth: 0, gap: 4 },
  foodName: {
    color: theme.text,
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: -0.25,
  },
  foodMeta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  serving: { color: theme.text, fontSize: 14, fontWeight: "500" },
  metaText: { color: theme.secondaryText, fontSize: 13 },
  searchStatus: { paddingBottom: 12 },
  searchStatusText: { color: theme.secondaryText, fontSize: 13, lineHeight: 19 },
  searchingText: { flexDirection: "row" },
  searchingCenter: { flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: 80 },
  searchingBase: { color: theme.secondaryText, fontSize: 13, lineHeight: 19 },
  searchingHighlight: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, color: theme.text, fontSize: 13, lineHeight: 19 },
  empty: { paddingVertical: 22, alignItems: "center" },
  emptyText: {
    color: theme.secondaryText,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  sources: { alignItems: "center", gap: 4, marginTop: 20, marginBottom: 24 },
  sourceText: { color: theme.secondaryText, fontSize: 12 },
  sourceLink: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 4 },
  pressed: { opacity: 0.68 },
});
