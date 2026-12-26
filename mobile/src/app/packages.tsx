import {} from 'react-native';
import {Text} from '../components/Typography';
import {useManila} from '../ManilaContext';
import {BundleCard,CatalogFeedback,TestNotice} from '../components/UI';
import {Screen,layout} from '../components/Sections';
export default function Packages(){const {bundles,loading,error}=useManila();return <Screen><Text style={layout.title}>Manila-paket</Text><Text style={layout.body}>Våra utvalda kombinationer från menyn. Priser inklusive moms.</Text><TestNotice/>{loading||error||!bundles.length?<CatalogFeedback emptyText="Inga paket är tillgängliga idag."/>:bundles.map(b=><BundleCard key={b.key} bundle={b}/>)}</Screen>;}
