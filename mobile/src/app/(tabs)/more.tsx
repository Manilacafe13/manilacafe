import {useInstallStats} from "../../InstallStatsContext";
import {ScrollView} from 'react-native';
import {Text} from '../../components/Typography';
import {router} from 'expo-router';
import {BrandHeader,Page,TestNotice,openWebsite} from '../../components/UI';
import {ActionRow,Section,layout} from '../../components/Sections';
export default function More(){const stats=useInstallStats();return <Page><BrandHeader/><ScrollView contentContainerStyle={layout.content}>
 <Text style={layout.title}>Mer</Text>
 <Section><Text style={layout.heading}>Ditt Manila</Text><ActionRow label="Följ en beställning" description="Aktuell orderstatus" icon="receipt-outline" onPress={()=>router.push('/track')}/><ActionRow label="Mitt konto & beställningar" description="Dina order och stämplar" icon="person-outline" onPress={()=>router.push("/account")}/><ActionRow label="Lojalitetsprogram" icon="gift-outline" onPress={()=>router.push('/rewards')}/><ActionRow label="Favoriter" icon="heart-outline" onPress={()=>router.navigate('/favorites')}/></Section>
 <Section><Text style={layout.heading}>Beställning & hjälp</Text><ActionRow label="Företag & event" icon="people-outline" onPress={()=>router.push('/business')}/><ActionRow label="Leverans & avhämtning" icon="bicycle-outline" external onPress={()=>openWebsite('/leverans')}/><ActionRow label="Kontakta oss" icon="chatbubble-ellipses-outline" external onPress={()=>openWebsite('/kontakt')}/><ActionRow label="Besök hemsidan" icon="globe-outline" external onPress={()=>openWebsite()}/></Section>
 <Section><Text style={layout.heading}>Villkor</Text><ActionRow label="Köpvillkor" icon="document-text-outline" external onPress={()=>openWebsite('/kopvillkor')}/><ActionRow label="Avbokning" icon="calendar-outline" external onPress={()=>openWebsite('/avbokning')}/><ActionRow label="Integritet" icon="shield-checkmark-outline" external onPress={()=>openWebsite('/integritet')}/></Section>
 {stats.available&&stats.ready&&<Section><Text style={layout.heading}>Integritet</Text><ActionRow label={stats.enabled?"Stäng av appstatistik":"Tillåt appstatistik"} description={stats.busy?"Uppdaterar…":stats.pendingRemoval?"Radering väntar på anslutning":stats.enabled?"Aktiverat · valfritt":"Avstängt · valfritt"} icon="analytics-outline" onPress={()=>{if(!stats.busy)stats.change();}}/></Section>}
 <TestNotice/>
 </ScrollView></Page>;}
