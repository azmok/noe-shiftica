// The lens of Liquid B.01.1 (#007), ported from the approved study
// (docs/renewal/.../storyboard-b01/gpt-liquid-b01-1.html at e955f51). Positions are viewport
// fractions, top left origin; distances are fractions of the viewport height. No page is painted
// outside the lens, and there are deliberately no reflections (stripes) under it: a soft shadow only.
export const vertex = `#version 300 es
 out vec2 uv;
 void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}`

export const fragment = `#version 300 es
 precision highp float;
 in vec2 uv;out vec4 outColor;
 uniform sampler2D lightPlate,nightPlate,inkPlate,glyph,oldPage,newPage;
 // t is the journey's clock and holds while the route is slow. flow never stops.
 uniform float theme,t,flow,aspect;
 uniform vec2 origin;
 float ramp(float a,float b){return smoothstep(a,b,t);}
 float bell(float v){return exp(-v*v);}
 vec3 page(vec2 p){return t<2.7?texture(oldPage,p).rgb:texture(newPage,p).rgb;}

 float joinDrop(float a,float b,float k){
   float h=max(k-abs(a-b),0.)/k;
   return max(a,b)+k*h*h*.25;
 }
 float inkAt(float frame,vec2 coord){
   vec2 tile=vec2(mod(frame,10.),floor(frame/10.));
   return texture(inkPlate,(tile+clamp(coord,.006,.994))/vec2(10.,9.)).r;
 }
 // Damped capillary modes, excited by growth and neck release.
 float kick(float time,float rate,float drag){
   float u=max(0.,time);
   return sin(rate*u)*exp(-drag*u)*smoothstep(0.,.055,u);
 }
 float edgePulse(float y,float time){
   float lag=time-3.06-.36*y;
   return (.077*kick(lag,14.,2.55)*sin(7.*y+1.2)+.033*kick(lag-.16,21.,3.4)*cos(14.*y));
 }

 // The page around the lens is not painted: a sharp still lies under this canvas before the
 // route changes, the real article after it. Only what the lens tints is covered (premultiplied).
 vec4 tinted(vec3 c,float k){
   return vec4(clamp(c,0.,1.),1.)*smoothstep(.0,.02,k);
 }

 // A thin strip of liquid connecting a pinned contact to the receding mass.
 float wetBridge(vec2 p,vec2 a,vec2 b,float w,float sag){
   vec2 ab=b-a;
   float u=clamp(dot(p-a,ab)/max(.000001,dot(ab,ab)),0.,1.);
   vec2 q=mix(a,b,u);
   q.y+=sag*4.*u*(1.-u);
   return w*(.48+1.65*pow(abs(2.*u-1.),2.))-length(p-q);
 }
 void main(){
 vec2 p=uv,ratio=vec2(aspect,1.);
 // The study is drawn at .4615 (phone portrait). On wider screens, narrow keeps sideways
 // reaches the same length on screen and wide lets the number and the lens use the height.
 float narrow=min(1.,.461538/aspect),wide=smoothstep(.62,1.5,aspect);
 float tall=clamp(aspect/.461538,1.,1.9);
 vec2 plane=vec2(tall*narrow,tall);
 float tilt0=mix(1.,.3,wide)/narrow;
 float closeup=ramp(1.24,2.37),exitPhase=ramp(2.94,4.68);
 float r=.001+.033*ramp(.04,.55)+.055*ramp(.32,1.02)+.073*ramp(.98,1.60)+.23*ramp(1.35,2.12)+.322*ramp(1.73,2.40);
 // The study's own path first, so the drop keeps its shape while it holds on to the rule;
 // whatever is left to the middle of this screen is travelled after it lets go.
 float travel=ramp(1.28,2.22);
 vec2 center=origin+vec2(-.29*narrow*ramp(.52,2.18),-.068*ramp(.5,2.25))+travel*(vec2(.48,.505)-origin+vec2(.29*narrow,.068));
 vec2 v=(p-center)*ratio;
 float tension=ramp(.19,.76)*(1.-ramp(1.7,2.24));
 float squash=.28*kick(t-.25,15.,2.55)-.32*kick(t-.86,12.8,2.65)+.32*kick(t-1.38,11.,3.4);
 float lag=.23*kick(t-.34,15.,2.6)-.22*kick(t-.97,12.8,2.65)+.23*kick(t-1.51,11.,3.4);
 float body=ramp(.11,.51)*(1.-ramp(1.69,2.24));
 float stretchB=body*squash;
 v.y-=.009*bell((t-.83)/.24)+.024*bell((t-1.64)/.31);
 v.y-=r*body*(.065+lag*.55);
 v.x+=v.y*(.28*ramp(.86,1.79)+body*(.55*lag-.23*squash));
 v*=vec2(exp(-stretchB),exp(stretchB));
 float level=clamp(v.y/r,-1.,1.);
 v.x*=1.-body*(.081+.34*lag)*level;
 v.x+=r*body*.29*lag*(1.-level*level);
 float dist=length(v);
 float angle=atan(v.y,v.x+.000001);
 dist*=1.+tension*(.049*sin(3.*angle-4.*t)+.029*cos(2.*angle+6.*t));

 float skin=body*(.25*lag*sin(3.*angle-.4)+.035*kick(t-.67,18.,2.1)*cos(4.*angle+.5));
 dist*=1.+skin;
 vec2 unit=v/max(.00001,dist);
 float front=.95-1.31*ramp(3.20,4.18)+narrow*(-1.32*(p.y-.49)*(p.y-.49)+.045*sin(13.*p.y-6.*flow)+edgePulse(p.y,t));
 float peak=ramp(1.47,2.08)*(1.-ramp(3.27,3.65));
 float rollT=flow-2.65;
 float depart=ramp(3.01,3.88);
 vec2 mid=vec2(.51+.058*sin(6.*rollT)-1.02*depart,.5+.021*sin(7.4*rollT));
 vec2 radius=vec2(mix(.608,.49,wide)+.046*cos(8.*rollT),.396+.029*sin(7.2*rollT));
 vec2 w=(p-mid)/radius;
 w.x+=.21*w.y+.086*sin(4.7*w.y+6.4*rollT);
 w.y+=.052*sin(3.6*w.x-5.8*rollT);
 float theta=atan(w.y,w.x+.00001);
 float depth=1.-length(w)*(1.+.041*cos(3.*theta+6.*rollT)+.023*sin(4.*theta-4.*rollT));
 float d=mix(r-dist,.298*depth,ramp(1.39,1.99));
 d=mix(d,(front-p.x)*ratio.x,ramp(3.29,3.62));

 float plain=d;
 float wet=ramp(.07,.38)*(1.-ramp(1.46,1.97));
 float pinY=origin.y;
 float contact=bell((p.y-pinY)/(.008+.27*r));
 // The line wets before the rest of the lens. Its two ends hold during recoil.
 if(t<2.05&&wet>0.){
   float foot=.007+.22*r+.014*ramp(.19,.62);
   float hold=clamp((p.x-center.x)*ratio.x,-.38*foot,foot);
   float seat=length(vec2((p.x-center.x)*ratio.x-hold,(p.y-pinY)*1.35));
   float meniscus=.62*r+.004-seat;
   float blend=joinDrop(d,meniscus,.42*r+.003);
   d=mix(d,blend,wet*.75);
   float reach=.045*ramp(.09,.58)+.075*ramp(.62,1.2);
   float anchor=origin.x-.30*narrow*ramp(.84,1.5);
   vec2 start=vec2(anchor-reach*narrow,pinY)*ratio;
   vec2 tip=vec2(origin.x+min(.176,reach*1.27)*narrow,pinY)*ratio;
   float strip=wetBridge(p*ratio,start,tip,.004+r*.046,.002);
   d=mix(d,joinDrop(d,strip,.15*r+.002),min(wet,1.));
 }
 float lift=max(d-plain,0.);
 float attached=0.;
 float pool=0.;
 if(t>3.1){
  for(int j=0;j<3;j++){
   float i=float(j);
   float y0=.248+.223*i;
   float x0=.54-.069*i;
   float release=3.79+.121*i;
   float u=t-release;
   float hold=smoothstep(-.48,-.27,u);
   float snap=smoothstep(-.012,.15,u);
   float fade=1.-smoothstep(.146,.325,u);
   if(hold*fade<.0001)continue;
   float elasticKick=kick(u,31.,8.);
   float force=.41*elasticKick+.29*bell((u+.025)/.085);
   float rad=(.045+.001*i)*hold*fade;
   vec2 cap=vec2(x0-.026*hold-.28*snap-.064*elasticKick-.37*smoothstep(.095,.31,u),y0+.014*hold+.016*elasticKick+.027*snap);
   vec2 diff=(p-cap)*ratio;
   diff*=vec2(exp(-force),exp(force));
   float bulge=rad-length(diff);
   float root=.95-1.31*ramp(3.20,4.18)+narrow*(-1.32*(y0-.49)*(y0-.49)+.045*sin(13.*y0-6.*flow)+edgePulse(y0,t));
   float stretchX=max(0.,cap.x-root);
   float split=smoothstep(-.026,.068,u);
   vec2 A=vec2(max(-.14,root-.045),y0)*ratio;
   vec2 B=cap*ratio;
   float sag=.010*smoothstep(.0,.23,stretchX);
   float width=(.041-.028*smoothstep(-.24,.012,u))*hold;
   float prior=d;
   float k=.059*hold*fade+.0001;
   if(stretchX>0.&&split<1.){
    vec2 ab=B-A; float along=clamp(dot(p*ratio-A,ab)/max(dot(ab,ab),.000001),0.,1.);float eased=along*along*(3.-2.*along);vec2 off=p*ratio-mix(A,B,along);off.y-=sag*4.*eased*(1.-eased);float thread=width*(.58+1.04*pow(abs(2.*eased-1.),2.))-length(off);
    float pinch=bell((p.x-mix(A.x/ratio.x,cap.x,.52))/.085);
    thread-=split*(.018+.047*pinch);
    float m=smoothstep(.0,.038,stretchX)*(1.-smoothstep(.59,1.,split));
    d=mix(d,joinDrop(d,thread,k),m);
   }
   d=joinDrop(d,bulge,k);
   pool=max(pool,hold*fade*bell(length(diff)/max(.001,rad*1.37)));
   attached=max(attached,smoothstep(.0,.012,d-prior));
  }
 }
 float bonded=clamp(wet*contact*.50+smoothstep(.0,.021,lift)+attached,0.,1.);
 vec2 slopeWet=vec2(-dFdx(d),dFdy(d))/max(.000001,abs(dFdy(p.y)));
 // Thickness rolls into the returning edge. Shadow, caustic and ray offset share one profile.
 float vol=ramp(3.03,3.49);
 float widthV=mix(.085,.044,pool);
 float dep=clamp(d/widthV,0.,1.);
 float capZ=sqrt(max(.00001,dep*(2.-dep)));
 vec2 nxy=slopeWet/(.24+length(slopeWet));
 vec3 N=normalize(vec3(nxy*(1.-dep),.12+capZ));
 vec3 T=refract(vec3(0,0,-1),N,1./1.334);
 vec2 shiftV=T.xy*widthV*(.4+.92*capZ)/ratio;
 float roll=vol*(1.-smoothstep(.060,.147,d));
 vec3 bg=page(p);
 float clean=ramp(1.64,2.16)*(1.-ramp(2.99,3.38));
 vec3 paperB=vec3(1.-theme);
 bg=mix(bg,paperB,clean);
 float cover=clean;
 vec4 after=vec4(paperB,1.)*clean;
 float footB=bell((p.y-mid.y-radius.y-.011)/.028)*bell((p.x-mid.x+.14)/.45);
 bg=mix(bg,vec3(.035,.064,.16),peak*footB*.44);
 cover=max(cover,peak*footB*.44);
 after=mix(after,vec4(.035,.064,.16,1.),peak*footB*.44);
 float shade=vol*(1.-smoothstep(4.395,4.488,t))*bell((d+.003)/.009);
 bg=mix(bg,vec3(.026,.066,.19),shade*(.205-.022*theme));
 cover=max(cover,shade*(.205-.022*theme));
 after=mix(after,vec4(.026,.066,.19,1.),shade*(.205-.022*theme));
 float onset=ramp(.055,.235)*(1.-ramp(1.97,2.17));
 float strengthV=onset;
 float sd=d/r;
 vec2 uvDrop=v/r;
 float bottom=smoothstep(.31,.91,uvDrop.y);
 float flank=abs(uvDrop.x);
 float shine=bell((sd+.075)/.067)*(.35+.65*bell((flank-.57)/.25));
 float innerGlow=bell((sd+.19)/.036)*bell(flank/.49);
 float occlusion=bell((sd+.026)/.103)*(.04+.96*bottom);
 vec3 shadowed=mix(bg,vec3(.015,.045,.11),min(.62,occlusion*.61));
 shadowed+=vec3(.78,.835,.95)*bottom*(shine*.85+innerGlow*.49);
 bg=mix(bg,shadowed,strengthV);
 cover=max(cover,strengthV*max(min(.62,occlusion*.61),bottom*(shine*.85+innerGlow*.49)));
 vec4 around=t<2.7?tinted(bg,cover):after;
 if(d<-.002||t<.04||t>=4.49){outColor=around;return;}
 float h=clamp(dist/r,0.,1.);
 vec3 normal=vec3(unit*h,sqrt(max(0.,1.-h*h)));
 // The surface normal drives both the glint and the refracted article.
 normal.xy*=vec2(exp(-stretchB),exp(stretchB));
 normal.x+=body*lag*normal.y*.64;
 normal=normalize(normal);
 normal=normalize(mix(normal,normalize(vec3(slopeWet,.42+12.*max(d,.0))),bonded*smoothstep(.33,.90,h)));
 vec3 ray=refract(vec3(0,0,-1),normal,1./1.333);
 vec2 bend=ray.xy/max(.2,-ray.z)*r*.88/ratio;
 float thick=1.-smoothstep(.0,.032,d);
 bend*=1.-.91*bonded;
 vec2 dest=p+vec2(-.033,.018)*thick*(1.-.87*attached);
 dest=mix(dest,p+shiftV,roll);
 vec3 under=page(t<2.7?p+bend:dest);
 float surfaceMix=ramp(1.48,2.32)*(1.-ramp(3.28,4.16));
 vec2 local=vec2(.5)+v/(2.*r);
 vec2 sampleUV=mix(local,p,closeup);
 sampleUV.y+=body*(.32*lag-.21*squash)*(.45+local.x*.32)*(1.-closeup);
 sampleUV.x+=.105*(2.7-t)+.32*exitPhase;
 sampleUV.y+=.065*(t-2.7)*(1.-sampleUV.y)+.09*(1.-closeup)*(1.-sampleUV.y);sampleUV.x=clamp(sampleUV.x,0.,1.);
 float frame=min(t*20.,88.999);
 vec2 coord=(sampleUV-vec2(.0,.29))/vec2(1.,.73);
 float dye=mix(inkAt(floor(frame),coord),inkAt(floor(frame)+1.,coord),fract(frame));
 float charge=ramp(.47,1.68);
 vec3 light=texture(lightPlate,sampleUV).rgb,night=texture(nightPlate,sampleUV).rgb;
 float x=p.x;
 float distA=p.y-(.55-.31*x+.028*cos(5.*x));
 float distB=p.y-(.77-.32*x-.036*sin(5.*x));
 float fold=exp(-abs(distA)*92.)-.8*exp(-abs(distB)*66.);
 float ridge=clamp(night.g+1.-light.g,0.,1.);
 float slide=1.22*(1.-ramp(1.68,2.72))-1.36*ramp(2.91,3.84);
 vec2 q=vec2((x-.5-slide)*.947/plane.x+.5,(p.y-.507+.305*tilt0*(x-.5)-slide*.125)/(.295*plane.y)+.5);
 q+=vec2(.013*sin(8.*p.y),.026*sin(6.*x+1.))+vec2(.037,.12)*fold+vec2(.014,.05)*ridge;
 float a=texture(glyph,q).a*step(0.,q.y)*step(q.y,1.)*step(0.,q.x)*step(q.x,1.);
 a*=1.-.87*smoothstep(.05,.6,night.b-night.r)*smoothstep(.48,.75,p.y);
 vec3 material=mix(light,night,mix(a,1.-a,theme));

 float blue=smoothstep(.065,.44,night.b-night.r);
 float bloom=clamp(smoothstep(.0,.65,dye)+smoothstep(.73,.995,sampleUV.y)*charge+ramp(1.46,2.48),0.,1.);
 float pigment=blue*bloom*charge*(1.-ramp(3.52,4.03));
 float reflection=clamp(night.g+1.-light.g,0.,1.)*.64*ramp(.42,1.58)*(1.-ramp(3.51,4.22));

 float amount=max(surfaceMix,max(pigment,reflection*(1.-blue*(1.-bloom))))*(1.-ramp(3.22,3.60));
 vec3 col=mix(under,material,amount);
 float density=smoothstep(.01,.83,dye);
 vec3 cobalt=mix(vec3(.004,.03,.34),vec3(.018,.17,1.),.35+.65*density);
 float strength=(.83-.66*bell((t-2.7)/.49))*(1.-ramp(3.25,3.66));
 col=mix(col,cobalt,strength*density*(1.-.74*a)*(1.-ramp(3.51,4.1)));

 float boundary=1.-smoothstep(0.,min(.023,.2*r),d);
 float rim=bell((d-.0015)/(.0016+.0011*body));
 vec3 reflected=reflect(vec3(0,0,-1),normal);
 float spec=bell((reflected.x+.52)/.22)*bell((reflected.y+.56)/.13)*smoothstep(.1,.46,reflected.z);
 col=mix(col,vec3(.018,.07,.21),boundary*(.49-.13*body));
 float outer=bell((d-.008)/.002)*(.5+.5*sin(3.*angle+3.*t));
 col+=vec3(.75,.88,1.)*outer*.39;
 col+=vec3(.82,.91,1.)*(rim*(.77+.22*unit.y)+spec*(1.-closeup)+.32*bell((d-.005)/.0013));
 float sheen=bell((d-.002)/.0016);
 col=mix(col,col*.77+vec3(.11,.18,.36)*sheen,.72*bonded);
 vec3 R=reflect(vec3(0.,0.,-1.),N);
 float band=dot(R,normalize(vec3(-.74,-.53,.46)))+.11*sin(12.*p.y+4.*flow);
 float sky=bell((band+.44)/.31);
 float strip=bell((band+.57)/.075);
 float gleam=bell((band-.65)/.053);
 float caustic=bell((dep-.16-.036*R.y)/.060);
 vec3 cool=mix(vec3(.012,.042,.19),vec3(.14,.32,.82),.42+.35*N.y);
 vec3 gel=mix(col,cool,.21+.30*(1.-capZ)+.13*pool);
 gel+=vec3(.45,.64,1.)*(.30*sky+.35*caustic)+vec3(.93,.98,1.)*(.73*strip+.45*gleam);
 gel=mix(gel,vec3(.87,.95,1.),.48*bell((dep-.029)/.017));
 col=mix(col,gel,roll);
 // Optical entry treatment. The original distance field remains the silhouette.
 if(onset>0.){
   float u=clamp(sd,0.,1.);
   float z=sqrt(max(.001,u*(2.-u)));
   vec2 tangent=normalize(vec2(-uvDrop.y,uvDrop.x+.00001));
   vec2 tilt=uvDrop*vec2(exp(-stretchB),exp(stretchB));
   tilt.x+=.12*uvDrop.y+.35*lag*uvDrop.y;
   vec3 dome=normalize(vec3(tilt,z));
   vec3 incident=refract(vec3(0.,0.,-1.),dome,.7496);
   // The contact point pins the divider while the crown lifts text behind the lens.
   vec2 src=p+incident.xy*r*.43/ratio;
   src.y+=r*(.117*bell((uvDrop.x+.27)/.53)+.078*uvDrop.x)*(1.-.68*bonded);
   src.y-=.245*r*smoothstep(-.02,.44,-uvDrop.y);
   src.x-=.40*r*smoothstep(-.12,.50,-uvDrop.y);
   src=mix(src,p,.18*bonded);
   vec3 glass=mix(page(src),vec3(1.-theme),.98*smoothstep(.32,.54,uvDrop.y));
   float nearRim=1.-smoothstep(.0,.22,u);
   float top=smoothstep(.18,.97,-uvDrop.y);
   float paper=1.-theme;
   float side=bell((flank-.81)/.20);
   vec3 skyColor=mix(vec3(.21,.27,.37),vec3(.22,.29,.39),theme);
   glass=mix(glass,skyColor,(.048+.44*top+.16*side+.11*bottom+.22*nearRim));
   glass+=vec3(.17,.18,.21)*bell((u-.24)/.16)*(.38+.33*bottom);
   vec2 inkPlane=vec2(uvDrop.x+.12*lag,uvDrop.y);
   // Blue dye is advected in the original density atlas, with pigment gathering at the foot.
   vec2 inkUV=vec2(.235+.82*inkPlane.x,.98+1.26*(inkPlane.y-.98));
   float plume=mix(inkAt(floor(frame),inkUV),inkAt(floor(frame)+1.,inkUV),fract(frame));
   vec2 filUV=clamp(vec2(.31+.87*inkPlane.x,.80+.79*(inkPlane.y-.78)),.001,.999);
   vec3 fil=(.36*texture(nightPlate,filUV)+.16*(texture(nightPlate,filUV+vec2(.0025,.0))+texture(nightPlate,filUV-vec2(.0025,.0))+texture(nightPlate,filUV+vec2(.0,.0016))+texture(nightPlate,filUV-vec2(.0,.0016)))).rgb;
   float whorl=smoothstep(.08,.85,fil.b-fil.r);
   float mask=bell((inkPlane.x+.012)/.40)*smoothstep(.39,.84,inkPlane.y);
   float amt=clamp(mask*(.19+.82*whorl+2.1*plume+1.12*smoothstep(.69,.93,inkPlane.y)),0.,1.)*ramp(.38,1.08);
   glass=mix(glass,vec3(.002,.012,.135)+vec3(.008,.09,.93)*(whorl*.75+.25*plume),amt);
   vec2 cloud=vec2(inkPlane.x*.91+.04, .985-inkPlane.y);
   float rad=length(cloud);
   float phi=atan(cloud.y,cloud.x+.00001);
   float strands=0.;
   for(int k=0;k<5;k++){
     float l=float(k);
     float width=.12+.033*l;
     float twist=phi+.56*sin(5.*rad+1.34*l-1.3*t)+.17*sin(20.*rad-3.*l+2.*t);
     float filament=sin((twist-1.6)*8.+l+sin(twist*5.+l)*3.);
     strands+=bell(filament*4.2)*bell((rad-width)/.11);
   }
   float curl=smoothstep(.29,.79,inkPlane.y)*bell(cloud.x/.36)*ramp(.50,1.15)*clamp(strands,.0,1.);
   glass=mix(glass,vec3(.014,.094,.94),curl*.64);
   // Wide reflected studio panels and layered internal reflections around the lip.
   float a1=atan(tilt.y,tilt.x+.0001);
   float crescent=length(vec2((a1+2.213+.18*lag)/.48,(u-.219-.024*sin(4.*a1+t*2.))/.092));
   float panel=(1.-smoothstep(.74,1.09,crescent))*(.74+.24*bell((a1+2.25)/.26));
   glass=mix(glass,vec3(1.),panel);
   float high=bell((u-.106)/.034)*bell((a1+.92)/.47)+.94*bell((u-.167)/.026)*bell((a1+.28)/.24);
   float low=bell((u-.145)/.032)*bell((a1-2.22)/.46);
   float ringPos=u+.013*sin(6.*a1+t*1.6)+.006*sin(15.*a1-3.*t);
   float silver=bell((ringPos-.102)/.017);
   float rib=bell((ringPos-.065)/.013);
   float wall=bell((u-.052)/.057);
   vec3 backRay=page(clamp(p-(p-center)*1.52,0.,1.));
   float streak=.5+.5*cos(11.*a1+2.*t+28.*u);
   glass=mix(glass,vec3(.010,.018,.040)+.06*backRay+.115*streak,wall*.89);
   glass+=vec3(1.,.98,.94)*(high+low+.68*silver*(.18+.82*streak));
   glass+=vec3(.58,.71,.86)*(rib*.78+bell((u-.014)/.012)*.90);
   glass+=vec3(.84,.60,.37)*bell((u-.036)/.005)*(.18+.53*streak);
   glass+=vec3(.44,.53,.73)*bottom*bell((u-.073)/.039)*.41;
   // Air pockets refract a second time and rise at different rates.
   for(int j=0;j<3;j++){
    float i=float(j);
    vec2 at=j==0?vec2(.24,.028):(j==1?vec2(.32,.27):vec2(.096,-.08));
    at+=vec2(.053*sin(4.*t+i)+.16*lag,-(.21+.03*i)*(t-1.12));
    float br=(j==0?.064:(j==1?.045:.022))*ramp(.38+.09*i,.72+.09*i);
    vec2 dv=(uvDrop-at)/max(.0001,br);
    float b=length(dv);
    if(b<1.45&&br>.001){
     float gl=bell(length((dv+vec2(.45,.49))/.23))+.83*bell((b-.80)/.12)*smoothstep(.0,.6,dv.y);
     vec3 pearl=mix(glass,vec3(.018,.047,.113),.80*bell((b-.75)/.33));
     pearl+=gl+vec3(.63,.76,.88)*bell((b-.97)/.094);
     glass=mix(glass,pearl,1.-smoothstep(1.,1.23,b));
    }
   }
   col=mix(col,glass,strengthV);
 }

 if(peak>0. && d>-.001){
 float u=clamp(d/.298,0.,1.);
 float z=sqrt(max(.0001,u*(2.-u)));
 vec3 dome=normalize(vec3(w.x+.12*w.y,w.y+.07*w.x,z));
 vec3 rayB=refract(vec3(0.,0.,-1.),dome,.7498);
 float phase=6.6*rollT;
 vec2 st=p+rayB.xy*vec2(.19*mix(1.,narrow,.6),.13)+.014*sin(6.*w.yx+phase);
 float drift=1.06*(1.-ramp(1.79,2.56))-.93*ramp(2.92,3.68);
 vec2 digit=vec2((st.x-.5-drift)/(.905*plane.x)+.5,(st.y-.485+.05*wide+.296*tilt0*(st.x-.5-drift)+.015*sin(phase+3.*w.x))/(.282*plane.y)+.5);
 float letter=texture(glyph,clamp(digit,0.,1.)).a*step(0.,min(digit.x,digit.y))*step(max(digit.x,digit.y),1.);
 vec3 lens=mix(paperB,vec3(theme),letter);
 float edge=1.-smoothstep(.0,.29,u);
 float shadeB=.055+.23*edge+.22*bell((u-.23)/.16)*smoothstep(.05,.88,-w.y);
 lens=mix(lens,vec3(.28,.38,.59),shadeB);
 vec2 f=w*.5+.5;
 f.y+=.112*sin(rollT/1.6)+.04*sin(7.*f.x-phase);
 f.x+=.05*cos(11.*f.y+phase);
 vec2 ink=f;
 for(int j=1;j<=5;j++){
   float k=float(j)*1.95;
   ink+=.066/k*sin(k*5.*ink.yx+vec2(phase,-phase)*.55+sin(k*ink*4.));
 }
 vec3 pigmentB=texture(nightPlate,clamp(ink,.001,.999)).rgb;
 float sw=clamp(pigmentB.b-pigmentB.r,0.,1.);
 float cloud=.5+.5*sin(32.*ink.y+13.*ink.x+3.*sin(17.*ink.x+phase*.45));
 float weightB=smoothstep(.52,.84,ink.y+.105*sw+.08*cloud+.042*sin(12.*ink.x));
 vec3 dyeB=mix(vec3(.003,.009,.17),vec3(.016,.16,1.),clamp(.65*sw+.41*cloud+.17*sin(63.*ink.y),0.,1.));
 dyeB+=vec3(.13,.24,.53)*bell((ink.y-.65+.13*sw)/.014);
 lens=mix(lens,dyeB,max(weightB,sw*.82*smoothstep(.34,.61,f.y)));
 float ring=u+.014*sin(theta*5.+phase)+.006*sin(11.*theta-phase);
 float glint=.5+.5*sin(theta*9.+phase+21.*u);
 lens=mix(lens,vec3(.008,.023,.066)+.18*glint,.86*bell((u-.067)/.055));
 lens+=vec3(.61,.75,1.)*(bell((ring-.018)/.012)+.82*bell((ring-.094)/.017)*glint+.69*bell((ring-.055)/.009)+.43*bell((ring-.159)/.025));
 float panelB=bell((theta+2.23+.12*sin(phase))/.43)*bell((ring-.213)/.076);
 lens=mix(lens,vec3(1.),min(1.,1.8*panelB));
 lens+=vec3(.76,.85,1.)*bell((theta+1.04)/.37)*bell((ring-.19)/.046);
 for(int j=0;j<6;j++){
   float l=float(j);
   vec2 pos=vec2(.42*sin(l*4.+.8)+.095*sin(phase*.68+l),mod(.56+.225*l-(.18+.032*l)*rollT,2.2)-1.1);
   vec2 dv=(w-pos)*vec2(.72,1.)/(j==2?.065:.021+.014*cos(2.*l));
   float b=length(dv);
   vec3 pearl=mix(lens,vec3(.008,.041,.14),.89*bell((b-.66)/.34));
   pearl+=vec3(.81,.91,1.)*(bell((b-.93)/.104)+bell(length(dv+vec2(.36,.44))/.29)+.84*bell((b-.74)/.16)*smoothstep(.0,.58,dv.y));
   lens=mix(lens,pearl,1.-smoothstep(.96,1.22,b));
 }
 col=mix(col,lens,peak);
 }
 outColor=mix(around,vec4(clamp(col,0.,1.),1),smoothstep(-.0008,.0008,d)*ramp(.04,.16));
 }`
