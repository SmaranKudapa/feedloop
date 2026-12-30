--!nocheck
-- SKIT KIT: the toolkit every One Million Studios skit is animated with. The same file runs in Roblox Studio (ModuleScript
-- "SkitKit", where the real recording is made) and in the cloud (shim.luau, where the agents look at their pictures).
-- Every part is anchored and placed by hand each frame, so limbs can stretch and turn from the middle of the shoulder.
-- Change VERSION with every change here: the recorder compares it with the copy saved in the Studio place.
local VERSION="skit-kit-1"
local RS,TS=game:GetService("RunService"),game:GetService("TweenService")
local F=workspace:WaitForChild("Skit") local fl=F:GetAttribute("Floor") or 1
local V,CF,A,C=Vector3.new,CFrame.new,CFrame.Angles,Color3.fromRGB
local r,sin,cos,exp,abs,pi=math.rad,math.sin,math.cos,math.exp,math.abs,math.pi
local E=Enum.EasingStyle local IN,OUT,IO=Enum.EasingDirection.In,Enum.EasingDirection.Out,Enum.EasingDirection.InOut
local QD,BK,EL,BO,SI=E.Quad,E.Back,E.Elastic,E.Bounce,E.Sine
local HIDE=CF(0,-80,0)
local k={VERSION=VERSION}
local function cl(x) return math.clamp(x,0,1) end
local function lp(a,b,q) return a+(b-a)*q end
-- 0 before a, 1 after b, in between one of Roblox's own easing curves (Quad Out unless said otherwise)
local function ez(t,a,b,st,di) return TS:GetValue(cl((t-a)/math.max(b-a,1e-4)),st or QD,di or OUT) end
-- 0, up to 1 at a, back to 0 at b (i and o = how long the way in and out take)
local function on(t,a,b,i,o) return ez(t,a,a+(i or .2),QD,IO)*(1-ez(t,b-(o or .2),b,QD,IO)) end
-- a wobble that starts at `at` and dies away: the squash after a landing, a hit, a stop
local function squash(t,at,am,f,dk) if t<at then return 0 end return am*exp(-(t-at)*(dk or 7))*cos((t-at)*(f or 22)) end

-- parts -----------------------------------------------------------------------------------------------------------------
local all,used={},{}
local SHAPE={ball=Enum.MeshType.Sphere,cyl=Enum.MeshType.Cylinder}
local function mk(size,col,shape,mat)
	local p=Instance.new("Part") p.Anchored=true p.CanCollide=false p.CanQuery=false p.TopSurface=Enum.SurfaceType.Smooth p.BottomSurface=Enum.SurfaceType.Smooth
	p.Size=size p.Color=col p.Material=mat=="neon" and Enum.Material.Neon or Enum.Material.SmoothPlastic p.CFrame=HIDE
	if shape and shape~="block" then local m=Instance.new("SpecialMesh") m.MeshType=SHAPE[shape] or shape m.Parent=p end
	p.Parent=F table.insert(all,p) return p
end
-- whatever isn't put somewhere in a frame is not in the picture in that frame
local function put(p,cf,sz) p.CFrame=cf if sz then p.Size=V(math.max(.03,sz.X),math.max(.03,sz.Y),math.max(.03,sz.Z)) end used[p]=true end
local function rod(p,a,b,dia) put(p,CFrame.lookAt((a+b)/2,b+V(0,1e-4,0))*A(0,r(90),0),V((b-a).Magnitude,dia,dia)) end
local function board(w,h,bg,str,col,ts)
	local p=mk(V(w,h,.3),bg) local g=Instance.new("SurfaceGui") g.Face=Enum.NormalId.Front g.CanvasSize=Vector2.new(w*100,h*100) g.LightInfluence=0 g.Parent=p
	local l=Instance.new("TextLabel") l.Size=UDim2.fromScale(1,1) l.BackgroundColor3=bg l.BorderSizePixel=0 l.RichText=true l.Font=Enum.Font.GothamBold l.TextSize=math.min(100,ts or 100) l.TextColor3=col l.Text=str or "" l.Parent=g
	-- bigger letters than Roblox's limit of 100: draw on a smaller canvas
	if (ts or 100)>100 then local q=100/ts g.CanvasSize=Vector2.new(w*100*q,h*100*q) l:SetAttribute("q",q) end
	return p,l
end
local texts={} local function text(l,s) if texts[l]~=s then texts[l]=s l.Text=s end end
local function face() local e={} for i=1,2 do e[i]={mk(V(1,1,1),C(255,255,255),"ball"),mk(V(1,1,1),C(15,15,15),"ball")} end return e end
-- eyes sit on a surface that faces -Z of cf; pop 0..1.5 pushes them out, lx/ly turn the pupils, spin makes them dizzy
local function putFace(e,cf,gap,sz,pop,lx,ly,spin)
	if (pop or 0)<=.02 then return end
	for i=1,2 do local w,p=e[i][1],e[i][2] local sx=(i==1 and -1 or 1) local px,py=lx or 0,ly or 0 if spin then px=cos(spin*sx+i)*.24 py=sin(spin*sx+i)*.24 end
		local s=sz*(.55+.45*pop) put(w,cf*CF(sx*gap,0,-s*pop*.35),V(s,s*1.25,s*(.5+pop)))
		local ps=s*.42 put(p,cf*CF(sx*gap+px*s,py*s,-s*pop*.35-s*(.25+pop*.5)+.03),V(ps,ps*1.2,ps*.5)) end
end

-- the two characters ----------------------------------------------------------------------------------------------------
for _,p in F:GetChildren() do local n=p.Name if n=="Sign" or n=="Border" or n=="Leg" or n=="Block" then p.CFrame=HIDE end end
local function rig(m)
	local j={T=m:WaitForChild("Torso"),H=m:WaitForChild("Head"),RA=m:WaitForChild("Right Arm"),LA=m:WaitForChild("Left Arm"),RL=m:WaitForChild("Right Leg"),LL=m:WaitForChild("Left Leg"),R=m:WaitForChild("HumanoidRootPart")}
	local acc=m:FindFirstChildOfClass("Accessory") j.hat=acc and acc:FindFirstChild("Handle") j.face=j.H:FindFirstChildOfClass("Decal")
	if j.hat then j.hatOff=j.H.CFrame:ToObjectSpace(j.hat.CFrame) local ms=j.hat:FindFirstChildOfClass("SpecialMesh") j.hatMesh=ms j.hatScale=ms and ms.Scale j.hatSize=j.hat.Size end
	for _,d in m:GetDescendants() do if d:IsA("Motor6D") or d:IsA("Weld") or d:IsA("WeldConstraint") then d:Destroy() end end
	for _,d in m:GetDescendants() do if d:IsA("BasePart") then d.Anchored=true d.CanCollide=false end end
	return j
end
local function limb(p,frame,px,py,o,w,h,dz,sd)
	-- o={swing,out,length,thickness}. The end block of the limb stays inside the shoulder at any angle
	local th=(o[4] or 1) local len=2*(o[3] or 1)
	p.Size=V(math.max(.05,w*th),math.max(.05,len*h),math.max(.05,dz*th))
	p.CFrame=frame*CF(px,py,0)*A(0,0,r(sd*(o[2] or 0)))*A(r(o[1] or 0),0,0)*CF(0,-(len*h/2-.5*h),0)
end
local function pose(j,p)
	local w,h,dz=p.w or 1,p.h or 1,p.dz or p.w or 1
	local R=CF(p.pos)*(p.rot or CF())*A(0,r(p.yaw or 0),0)
	local T=R*CF(0,2*h,0)*A(r(p.lean or 0),0,r(p.tilt or 0))*CF(0,h,0)
	j.R.CFrame=T j.T.Size=V(2*w,2*h,dz) j.T.CFrame=T
	limb(j.RA,T,1.5*w,.5*h,p.ra or {},w,h,dz,1) limb(j.LA,T,-1.5*w,.5*h,p.la or {},w,h,dz,-1)
	limb(j.RL,R,.5*w,1.5*h,p.rl or {},w,h,dz,1) limb(j.LL,R,-.5*w,1.5*h,p.ll or {},w,h,dz,-1)
	local hd=p.head or {0,0,0} local ns=p.neck or 0 local hw,hh=p.hw or w,p.hh or h
	local NB=T*CF(0,h,0)*A(0,r(hd[2] or 0),0)*A(r(hd[1] or 0),0,r(hd[3] or 0)) local HC=NB*CF(0,ns+.5*hh,0)
	j.H.Size=V(2*hw,hh,p.dz and dz or hw) j.H.CFrame=HC
	if j.hat then j.hat.CFrame=p.hat or HC*CF(j.hatOff.X*hw,j.hatOff.Y*hh,j.hatOff.Z*(p.dz and dz or hw))*(j.hatOff-j.hatOff.Position)
		local hs=p.hats or 1 if j.hatMesh and j.hatScale then j.hatMesh.Scale=j.hatScale*hs elseif j.hatSize then j.hat.Size=j.hatSize*hs end end
	return T,HC,NB,ns
end
local rigs={d=rig(F:WaitForChild("Diggy")),n=rig(F:WaitForChild("Nooby"))}
local nEyes,nMouth,neckN,neckD=face(),mk(V(1,1,1),C(40,10,12),"ball"),mk(V(1,1,1),C(245,205,48),"cyl"),mk(V(1,1,1),C(17,17,17),"cyl")
-- the end of a hand / the head in the world, after the characters were posed in this frame (use it in later())
function k.hand(who,side) local p=rigs[who][side=="L" and "LA" or "RA"] return p.CFrame*CF(0,-p.Size.Y/2,0) end
function k.headOf(who) return rigs[who].H.CFrame end

-- what a skit declares once, in its setup ---------------------------------------------------------------------------------
local cams,follows,cuts,hits,puffs,hops,data={},{},{},{},{},{},{sfx={},cards={},music={}}
k.data=data
function k.cam(keys) for _,q in keys do table.insert(cams,q) end table.sort(cams,function(a,b) return a[1]<b[1] end) end
function k.follow(a,b,fn) table.insert(follows,{a,b,fn}) end
function k.hit(t,s) table.insert(hits,{t,s or .3}) end
function k.puff(t,x,y,z,size,dur,up) table.insert(puffs,{t,dur or .45,x,y,z,size or .5,up}) end
function k.hop(t,h) table.insert(hops,{t,h or 1.5}) end
function k.sfx(t,name,gain,arg) table.insert(data.sfx,{t,name,gain or 1,arg}) end
function k.card(a,b,code,tag) table.insert(data.cards,{a,b,code,tag}) end
function k.quiet(a,b,level) table.insert(data.music,{a,b,level or 0}) end
local home={n={13,1.2,0},d={-13,-.4,0}}
function k.home(who,x,z,yaw) home[who]={x,z,yaw or 0} end
local after={} function k.later(fn) table.insert(after,fn) end
local cloud={} for i=1,34 do cloud[i]={p=mk(V(1,1,1),C(238,240,245),"ball"),a=i/34*6.283+((i*.71)%1)*.3,s=((i*.618)%1)*8+6,k=((i*.383)%1)*1.3+1.1,i=i} cloud[i].p.CastShadow=false end
local town={} for _,p in F:GetChildren() do if p:IsA("BasePart") and p:GetAttribute("G") then table.insert(town,{p=p,c=p.CFrame,g=p:GetAttribute("G")}) end end
local cam=workspace.CurrentCamera local dof=game:GetService("Lighting"):FindFirstChildOfClass("DepthOfFieldEffect")

local function camAt(t)
	if #cams==0 then return V(0,8.6,-30.5),V(0,6.6,1),60 end
	local a,b=cams[1],cams[1] for i=1,#cams do if cams[i][1]<=t then a=cams[i] b=cams[i+1] or cams[i] end end
	local q=b[1]>a[1] and cl((t-a[1])/(b[1]-a[1])) or 1
	for _,f in follows do if t>=f[1] and t<=f[2] then -- ease from the key before into following the point, and into the key after
		local P=f[3](t) local w=1-math.pow(abs(2*cl((t-f[1])/(f[2]-f[1]))-1),4) local u=cl((t-a[1])/math.max(b[1]-a[1],1e-4))
		return V(lp(lp(a[2],b[2],u),P.X,w),lp(lp(a[3],b[3],u),P.Y+.5,w),lp(lp(a[4],b[4],u),P.Z-12.5,w)),V(lp(lp(a[5],b[5],u),P.X,w),lp(lp(a[6],b[6],u),P.Y,w),lp(lp(a[7],b[7],u),P.Z+.3,w)),lp(a[8],b[8],u) end end
	q=TS:GetValue(q,b[9] or SI,IO)
	return V(lp(a[2],b[2],q),lp(a[3],b[3],q),lp(a[4],b[4],q)),V(lp(a[5],b[5],q),lp(a[6],b[6],q),lp(a[7],b[7],q)),lp(a[8],b[8],q)
end

local lines={} k.lines=lines
local function talk(who,t) for _,l in lines do if l.who==who and t>=l.from and t<l.to then return abs(sin(t*14)) end end return 0 end
function k.at(id,word) for _,l in lines do if l.id==id then return word and l.words and l.words[word] or l.from end end error("there is no line "..tostring(id)) end
function k.fin(id) for _,l in lines do if l.id==id then return l.to end end error("there is no line "..tostring(id)) end

for name,v in {V=V,CF=CF,A=A,C=C,r=r,sin=sin,cos=cos,exp=exp,abs=abs,pi=pi,QD=QD,BK=BK,EL=EL,BO=BO,SI=SI,IN=IN,OUT=OUT,IO=IO,cl=cl,lp=lp,ez=ez,on=on,squash=squash,mk=mk,put=put,rod=rod,board=board,text=text,face=face,putFace=putFace,fl=fl} do k[name]=v end

local always,beats,END
function k.load(film) for _,l in film.lines do table.insert(lines,l) end END=film.dur k.END=END always,beats=film.make(k) return END end
function k.frame(t)
	table.clear(used) table.clear(after)
	local b,n,d=sin(t*5),nil,nil local nt,dt=talk("n",t),talk("d",t)
	n={pos=V(home.n[1],fl,home.n[2]),yaw=home.n[3],h=1+.03*b,w=1-.015*b,ra={8,5},la={8,5},rl={0,2},ll={0,2},head={0,0,b*2},pop=0,lx=0,ly=0,mouth=0}
	d={pos=V(home.d[1],fl,home.d[2]),yaw=home.d[3],h=1+.025*b,w=1-.012*b,ra={6,4},la={6,4},rl={0,2},ll={0,2},head={5*dt,0,b*2}}
	if always then always(t,n,d) end
	for _,q in beats do if t>=q[1] and t<q[2] then q[3](t,n,d) break end end
	if not n.hh then n.hh=(1+.12*nt) n.hw=(1-.05*nt)*(n.hw or 1) end
	if n.gone then n.pos=V(0,-120,0) n.rot=nil n.pop=0 n.mouth=0 end if d.gone then d.pos=V(0,-120,0) d.rot=nil end
	local _,HC,NB,ns=pose(rigs.n,n) if ns>.05 then put(neckN,NB*CF(0,ns/2,0)*A(0,0,r(90)),V(ns+.3,.75,.75)) end
	rigs.n.face.Transparency=n.pop>.05 and 1 or 0 putFace(nEyes,HC*CF(0,.12*n.hh,-.52*(n.hw or 1)),.25,.5*(1+.3*n.pop),n.pop,n.lx,n.ly,n.spin) if n.mouth>.05 then put(nMouth,HC*CF(0,-.36*n.hh,-.56*(n.hw or 1)),V(.5,.42*n.mouth,.2)) end
	local _,_,DB,ds=pose(rigs.d,d) if ds>.05 then put(neckD,DB*CF(0,ds/2,0)*A(0,0,r(90)),V(ds+.3,.75,.75)) end
	for _,fn in after do fn() end
	local h=0 for _,z in hops do local q=(t-z[1])/.5 if q>0 and q<1 then h=z[2]*4*q*(1-q) end end for _,q in town do q.p.CFrame=h>0 and q.c+V(0,h*(.6+((q.g*7)%5)*.2),0) or q.c end
	local pf for _,q in puffs do if t>q[1] and t<q[1]+q[2] then pf=q end end
	if pf then local c0=(t-pf[1])/pf[2] for _,q in cloud do local rad=(2+q.s*(1-(1-c0)^3))*pf[6] local s=q.k*(.5+.5*pf[6])*(1-c0)+.05
		put(q.p,CF(pf[3]+cos(q.a)*rad,pf[4]+(pf[7] and sin(q.a*3)*rad*.5 or sin(c0*3.1)),pf[5]+sin(q.a)*rad*.7),V(s,s,s)) q.p.Transparency=.15+.6*c0 end end
	local p,q,fov=camAt(t) local s=0 for _,z in hits do if t>z[1] and t<z[1]+.7 then s+=exp(-(t-z[1])*7)*z[2] end end
	local o=V(sin(t*83)*s+sin(t*1.7)*.05,cos(t*71)*s+sin(t*2.2)*.04,0) cam.CameraType=Enum.CameraType.Scriptable cam.FieldOfView=fov cam.CFrame=CFrame.lookAt(p+o,q+o*.4)*A(0,0,r(s*2*sin(t*60)))
	if dof then dof.FocusDistance=(p-V(q.X,q.Y,0)).Magnitude end
	for _,x in all do if not used[x] then x.CFrame=HIDE end end
end

-- in Studio: workspace attributes drive it. At = hold this second; From + Go = play from there; Err = what went wrong
function k.run(film)
	k.load(film) pcall(function() game:GetService("StarterGui"):SetCoreGuiEnabled(Enum.CoreGuiType.All,false) end)
	local start workspace:GetAttributeChangedSignal("Go"):Connect(function() start=os.clock()-(workspace:GetAttribute("From") or 0) end)
	RS:BindToRenderStep("Skit",Enum.RenderPriority.Camera.Value+5,function() local t=workspace:GetAttribute("At") if not t then t=start and math.min(os.clock()-start,END) or 0 end local ok,e=pcall(k.frame,t) if not ok then workspace:SetAttribute("Err",tostring(e)) end end)
	workspace:SetAttribute("End",END) workspace:SetAttribute("Ready",true)
end
return k
