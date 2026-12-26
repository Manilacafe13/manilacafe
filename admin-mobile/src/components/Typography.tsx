import {createContext,useContext,type ReactNode} from 'react';
import {Text as NativeText,StyleSheet,Platform,type TextProps} from 'react-native';
import {fonts,tone} from '../theme';
// Font error fallback keeps the complete app usable even if an asset cannot load.
const FontContext=createContext(false);
export function FontProvider({ready,children}:{ready:boolean;children:ReactNode}){
 return <FontContext.Provider value={ready}>{children}</FontContext.Provider>;
}
export function Text({style,...props}:TextProps){
 const ready=useContext(FontContext);
 const flat=StyleSheet.flatten(style)??{};
 const weight=flat.fontWeight;
 const display=flat.fontFamily===fonts.display;
 const face=display?fonts.display:weight==='800'||weight==='900'?fonts.extra:weight==='700'||weight==='bold'?fonts.bold:weight==='600'?fonts.semibold:weight==='500'?fonts.medium:fonts.regular;
 const family=ready?(flat.fontFamily&&!display?flat.fontFamily:face):display?(Platform.OS==='ios'?'Georgia':'serif'):undefined;
 return <NativeText {...props} style={[{color:tone.plum},style,ready?{fontFamily:family,fontWeight:'normal'}:{fontFamily:family}]}/>;
}
export function useFontFamily(face:string){return useContext(FontContext)?face:undefined;}
