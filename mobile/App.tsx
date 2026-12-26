import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { apiBase, fetchCatalog, filterCatalog, formatPrice, productImage, type Product } from './src/catalog';
import { demoProducts } from './src/demo';

const tone = { paper: '#fcf8ff', white: '#ffffff', purple: '#7040a0', plum: '#342043', soft: '#f0e5f7', dim: '#6e6278', line: '#e4d7ef' };
const demoImages = {
  'demo-ube': require('./assets/menu_8.png'),
  'demo-float': require('./assets/menu_2.png'),
} as Record<string, number>;
let base: string | null = null;
let configurationError = false;
try { base = apiBase(process.env.EXPO_PUBLIC_MANILA_API_URL); }
catch { configurationError = true; }
const demo = !base && !configurationError;

function ProductCard({product}: {product: Product}) {
  const uri = productImage(product.image, base);
  const image = demo ? demoImages[product.id] : uri ? {uri} : undefined;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  return (
    <View style={styles.product}>
      {image && !failed ? <Image source={image} style={styles.productImage} resizeMode="cover" onError={() => setFailed(true)} accessibilityLabel={product.name}/> :
        <View style={[styles.productImage, styles.imagePlaceholder]}><Text style={styles.imagePlaceholderText}>Manila Café</Text></View>}
      <View style={styles.productBody}>
        <Text style={styles.itemCategory}>{product.category}</Text>
        <Text style={styles.productName}>{product.name}</Text>
        {product.description ? <Text style={styles.description}>{product.description}</Text> : null}
        <Text style={styles.price}>{formatPrice(product.priceIncludingVat)}</Text>
        {product.unavailable ? <Text style={styles.unavailable}>Inte tillgänglig</Text> : null}
      </View>
    </View>
  );
}

function Menu() {
  const [products, setProducts] = useState<Product[]>(demo ? demoProducts : []);
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(Boolean(base));
  const [error, setError] = useState(configurationError ? 'Utvecklingsmiljöns API-adress är ogiltig.' : '');
  const active = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    if (!base) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    setError('');
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const result = await fetchCatalog(base, controller.signal);
      if (active.current !== controller || controller.signal.aborted) return;
      setProducts(result);
      setCategory(prev => result.some(p => p.category === prev) ? prev : null);
    } catch {
      if (active.current !== controller) return;
      setError('Menyn kunde inte hämtas. Försök igen.');
      // Do not display stale availability as current or silently swap to demo data.
      setProducts([]);
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) setLoading(false);
    }
  }, []);
  useEffect(() => { void refresh(); return () => { const controller = active.current; active.current = null; controller?.abort(); }; }, [refresh]);

  const categories = useMemo(() => [...new Set(products.map(p => p.category))], [products]);
  const filtered = useMemo(() => filterCatalog(products, category, query), [products, category, query]);

  return <SafeAreaView style={styles.safe}>
    <StatusBar style="dark" />
    <View style={styles.top}>
      <Image source={require('./assets/manila-logo.png')} resizeMode="contain" style={styles.logo} accessibilityLabel="Manila Café"/>
      <Text style={styles.location}>Göteborg</Text>
    </View>
    <FlatList
      data={filtered}
      keyExtractor={p => p.id}
      renderItem={({item}) => <ProductCard product={item}/>}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      refreshControl={base ? <RefreshControl refreshing={loading} onRefresh={refresh} tintColor={tone.purple}/> : undefined}
      ListHeaderComponent={<View>
        <View style={styles.hero}>
          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>Smaken av Manila.</Text>
            <Text style={styles.heroText}>Filippinska favoriter i Göteborg.</Text>
          </View>
          <Image source={require('./assets/hero.png')} style={styles.heroImage} resizeMode="contain" accessibilityIgnoresInvertColors/>
        </View>
        <Text style={styles.notice}>{demo ? 'Testversion · exempelmeny, inga riktiga beställningar' : 'Testversion · endast menyvisning'}</Text>
        <Text style={styles.heading}>Meny</Text>
        <TextInput value={query} onChangeText={setQuery} placeholder="Sök i menyn" placeholderTextColor={tone.dim} accessibilityLabel="Sök i menyn" style={styles.search} returnKeyType="search" autoCorrect={false}/>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories} keyboardShouldPersistTaps="handled">
          {[null, ...categories].map(c => <Pressable key={c ?? 'all'} accessibilityRole="button" accessibilityState={{selected: category === c}} onPress={() => setCategory(c)} style={[styles.chip, category === c && styles.chipSelected]}>
            <Text style={[styles.chipText, category === c && styles.chipTextSelected]}>{c ?? 'Alla'}</Text>
          </Pressable>)}
        </ScrollView>
      </View>}
      ListEmptyComponent={loading ? <ActivityIndicator size="large" color={tone.purple} accessibilityLabel="Hämtar menyn"/> : error ?
        <View style={styles.empty}><Text style={styles.description}>{error}</Text>{base && <Pressable onPress={refresh} accessibilityRole="button" style={styles.retry}><Text style={styles.chipTextSelected}>Försök igen</Text></Pressable>}</View> :
        <View style={styles.empty}><Text style={styles.description}>Inga produkter hittades.</Text></View>}
      ListFooterComponent={filtered.length > 0 ? <Text style={styles.footer}>Alla priser inklusive moms.</Text> : undefined}
    />
  </SafeAreaView>;
}

export default function App() { return <SafeAreaProvider><Menu/></SafeAreaProvider>; }

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: tone.paper},
  top: {height: 76, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: tone.line},
  logo: {width: 105, height: 68},
  location: {color: tone.plum, fontSize: 14, fontWeight: '600'},
  list: {padding: 20, paddingBottom: 36, flexGrow: 1},
  hero: {minHeight: 168, borderRadius: 22, backgroundColor: tone.plum, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', padding: 18},
  heroCopy: {flex: 1, gap: 8},
  heroTitle: {fontWeight: '800', color: tone.white, fontSize: 29, letterSpacing: -1},
  heroText: {color: '#e8d8f6', fontSize: 15, lineHeight: 21},
  heroImage: {width: '39%', height: 136},
  notice: {fontSize: 13, lineHeight: 19, color: tone.dim, marginTop: 12},
  heading: {fontSize: 27, fontWeight: '800', color: tone.plum, marginTop: 27, marginBottom: 12},
  search: {backgroundColor: tone.white, borderWidth: 1, borderColor: tone.line, borderRadius: 13, minHeight: 48, paddingHorizontal: 15, color: tone.plum, fontSize: 16},
  categories: {gap: 8, paddingVertical: 16},
  chip: {paddingHorizontal: 16, minHeight: 44, justifyContent: 'center', borderRadius: 23, borderWidth: 1, borderColor: tone.line, backgroundColor: tone.white},
  chipSelected: {backgroundColor: tone.purple, borderColor: tone.purple},
  chipText: {fontSize: 14, fontWeight: '600', color: tone.plum},
  chipTextSelected: {fontWeight: '700', color: tone.white, fontSize: 14},
  product: {flexDirection: 'row', backgroundColor: tone.white, marginBottom: 12, borderWidth: 1, borderColor: tone.line, borderRadius: 17, overflow: 'hidden', padding: 10, gap: 13, alignItems: 'center'},
  productImage: {width: 108, height: 116, borderRadius: 11, backgroundColor: tone.soft},
  imagePlaceholder: {alignItems: 'center', justifyContent: 'center'},
  imagePlaceholderText: {color: tone.purple, fontSize: 12, fontWeight: '700'},
  productBody: {flex: 1, minWidth: 0, gap: 4},
  itemCategory: {fontSize: 12, fontWeight: '600', color: tone.purple},
  productName: {fontSize: 18, fontWeight: '700', color: tone.plum},
  description: {fontSize: 14, lineHeight: 20, color: tone.dim},
  price: {fontSize: 17, fontWeight: '800', color: tone.plum, marginTop: 3},
  unavailable: {fontSize: 13, color: '#a04444', fontWeight: '700'},
  empty: {padding: 22, gap: 14, alignItems: 'center'},
  retry: {backgroundColor: tone.purple, borderRadius: 13, paddingVertical: 14, paddingHorizontal: 20},
  footer: {fontSize: 13, color: tone.dim, textAlign: 'center', marginTop: 8},
});
