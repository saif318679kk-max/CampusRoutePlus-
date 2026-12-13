'use client';
import {useRef,useState} from 'react';
import {BookOpen,Pause,Play,Volume2} from 'lucide-react';

// Qur'an 2:255, copied word-for-word from Quran.com. The verse number is
// displayed separately from the verse text.
export const AYAT_AL_KURSI = "ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ ٱلۡحَيُّ ٱلۡقَيُّومُۚ لَا تَأۡخُذُهُۥ سِنَةٞ وَلَا نَوۡمٞۚ لَّهُۥ مَا فِي ٱلسَّمَٰوَٰتِ وَمَا فِي ٱلۡأَرۡضِۗ مَن ذَا ٱلَّذِي يَشۡفَعُ عِندَهُۥٓ إِلَّا بِإِذۡنِهِۦۚ يَعۡلَمُ مَا بَيۡنَ أَيۡدِيهِمۡ وَمَا خَلۡفَهُمۡۖ وَلَا يُحِيطُونَ بِشَيۡءٖ مِّنۡ عِلۡمِهِۦٓ إِلَّا بِمَا شَآءَۚ وَسِعَ كُرۡسِيُّهُ ٱلسَّمَٰوَٰتِ وَٱلۡأَرۡضَۖ وَلَا يَـُٔودُهُۥ حِفۡظُهُمَاۚ وَهُوَ ٱلۡعَلِيُّ ٱلۡعَظِيمُ";
const DUAS = [
  {label:'Kalimah',text:'لَا إِلَٰهَ إِلَّا اللَّهُ مُحَمَّدٌ رَسُولُ اللَّهِ'},
  {label:'Prayer for a journey',text:'سُبْحَـٰنَ ٱلَّذِى سَخَّرَ لَنَا هَـٰذَا وَمَا كُنَّا لَهُۥ مُقْرِنِينَ وَإِنَّآ إِلَىٰ رَبِّنَا لَمُنقَلِبُونَ'},
  {label:'Salawat',text:'صَلَّى اللَّهُ عَلَىٰ حَبِيبِهِ سَيِّدِنَا مُحَمَّدٍ وَآلِهِ وَسَلَّمَ'}
];
const RECITATION='https://verses.quran.com/Alafasy/mp3/002255.mp3';

export default function RemembranceRows(){
 const audio=useRef<HTMLAudioElement|null>(null);
 const [playing,setPlaying]=useState(false),[audioError,setAudioError]=useState(false),[paused,setPaused]=useState(false);
 async function toggleAudio(){
   if(!audio.current)return;
   try{setAudioError(false);if(audio.current.paused)await audio.current.play();else audio.current.pause();}
   catch{setPlaying(false);setAudioError(true);}
 }
 function group(duplicate:boolean){
   return <div className="remembrance-group" aria-hidden={duplicate||undefined}>
    {DUAS.map(item=><div className="remembrance-item" key={item.label}><span className="remembrance-item-label">{item.label}</span><span className="remembrance-arabic" lang="ar" dir="rtl">{item.text}</span></div>)}
   </div>;
 }
 return <div className="remembrance-rows">
  <section className="ayah-card" aria-labelledby="ayah-title">
   <div className="ayah-heading"><div><span className="ayah-kicker"><BookOpen size={15}/> THE HOLY QUR’AN · 2:255</span><h2 id="ayah-title">Ayat al-Kursi <span lang="ar" dir="rtl">آيَةُ الْكُرْسِيِّ</span></h2></div><span className="ayah-ornament" aria-hidden="true">✦</span></div>
   <p className="ayah-text" lang="ar" dir="rtl">{AYAT_AL_KURSI} <span className="ayah-number">﴿٢٥٥﴾</span></p>
   <div className="ayah-footer"><button type="button" className="ayah-listen" onClick={toggleAudio} aria-pressed={playing}>{playing?<Pause size={16}/>:<Volume2 size={16}/>} {playing?'Pause recitation':'Listen to recitation'}</button><span className="reciter-label">Mishary Rashid Alafasy</span><a href="https://quran.com/2/255" target="_blank" rel="noreferrer">Read on Quran.com</a></div>
   <audio ref={audio} preload="none" src={RECITATION} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>{setPlaying(false);setAudioError(true)}}/>
   {audioError&&<p className="ayah-audio-error" role="status">Recitation could not load. You can listen using the Quran.com link.</p>}
  </section>
  <section className="remembrance-card" aria-labelledby="remembrance-title">
   <div className="remembrance-heading"><div><span className="remembrance-kicker">WORDS FOR THE JOURNEY</span><h2 id="remembrance-title">A moment of remembrance</h2></div><button type="button" className="remembrance-pause" onClick={()=>setPaused(!paused)} aria-pressed={paused} aria-label={paused?'Resume moving prayers':'Pause moving prayers'}>{paused?<Play size={15}/>:<Pause size={15}/>} {paused?'Resume':'Pause'}</button></div>
   <div className="remembrance-viewport" tabIndex={0} aria-label="Moving prayers; focus or hover to pause"><div className={'remembrance-track '+(paused?'is-paused':'')}>{group(false)}{group(true)}</div></div>
  </section>
 </div>;
}
