-- Just enough of Roblox to run kit.luau and a skit outside Studio: the maths (Vector3, CFrame, easing), parts, and the set
-- of the owner's place. Nothing is drawn here; dump() prints where everything is, and look.py draws it.
local mt={V={},C={},K={}}
local function V3(x,y,z) return setmetatable({X=x or 0,Y=y or 0,Z=z or 0},mt.V) end
local isV=function(a) return getmetatable(a)==mt.V end
mt.V.__index=function(s,k) if k=="Magnitude" then return math.sqrt(s.X*s.X+s.Y*s.Y+s.Z*s.Z) elseif k=="Unit" then local m=s.Magnitude return V3(s.X/m,s.Y/m,s.Z/m) end return mt.V[k] end
mt.V.__add=function(a,b) return V3(a.X+b.X,a.Y+b.Y,a.Z+b.Z) end mt.V.__sub=function(a,b) return V3(a.X-b.X,a.Y-b.Y,a.Z-b.Z) end mt.V.__unm=function(a) return V3(-a.X,-a.Y,-a.Z) end
mt.V.__mul=function(a,b) if type(a)=="number" then return V3(a*b.X,a*b.Y,a*b.Z) elseif type(b)=="number" then return V3(a.X*b,a.Y*b,a.Z*b) end return V3(a.X*b.X,a.Y*b.Y,a.Z*b.Z) end
mt.V.__div=function(a,b) if type(b)=="number" then return V3(a.X/b,a.Y/b,a.Z/b) end return V3(a.X/b.X,a.Y/b.Y,a.Z/b.Z) end mt.V.__eq=function(a,b) return a.X==b.X and a.Y==b.Y and a.Z==b.Z end
function mt.V.Cross(a,b) return V3(a.Y*b.Z-a.Z*b.Y,a.Z*b.X-a.X*b.Z,a.X*b.Y-a.Y*b.X) end function mt.V.Dot(a,b) return a.X*b.X+a.Y*b.Y+a.Z*b.Z end function mt.V.Lerp(a,b,q) return a+(b-a)*q end
Vector3={new=V3,zero=V3(0,0,0),one=V3(1,1,1),xAxis=V3(1,0,0),yAxis=V3(0,1,0),zAxis=V3(0,0,1)}
-- CFrame: p, and the rotation by rows m[1..9]
local function cf(p,m) return setmetatable({Position=p,m=m},mt.C) end
local ID={1,0,0,0,1,0,0,0,1}
local function mm(a,b) local o={} for i=0,2 do for j=1,3 do o[i*3+j]=a[i*3+1]*b[j]+a[i*3+2]*b[3+j]+a[i*3+3]*b[6+j] end end return o end
local function mv(m,v) return V3(m[1]*v.X+m[2]*v.Y+m[3]*v.Z,m[4]*v.X+m[5]*v.Y+m[6]*v.Z,m[7]*v.X+m[8]*v.Y+m[9]*v.Z) end
local function tr(m) return {m[1],m[4],m[7],m[2],m[5],m[8],m[3],m[6],m[9]} end
mt.C.__index=function(s,k) if k=="X" or k=="Y" or k=="Z" then return s.Position[k] elseif k=="p" then return s.Position elseif k=="LookVector" then return V3(-s.m[3],-s.m[6],-s.m[9]) elseif k=="RightVector" then return V3(s.m[1],s.m[4],s.m[7]) elseif k=="UpVector" then return V3(s.m[2],s.m[5],s.m[8]) elseif k=="Rotation" then return cf(V3(),s.m) end return mt.C[k] end
mt.C.__mul=function(a,b) if isV(b) then return a.Position+mv(a.m,b) end return cf(a.Position+mv(a.m,b.Position),mm(a.m,b.m)) end
mt.C.__add=function(a,v) return cf(a.Position+v,a.m) end mt.C.__sub=function(a,v) return cf(a.Position-v,a.m) end
function mt.C.Inverse(a) local t=tr(a.m) return cf(-mv(t,a.Position),t) end function mt.C.ToObjectSpace(a,b) return a:Inverse()*b end function mt.C.ToWorldSpace(a,b) return a*b end function mt.C.PointToWorldSpace(a,v) return a*v end function mt.C.PointToObjectSpace(a,v) return a:Inverse()*v end function mt.C.VectorToWorldSpace(a,v) return mv(a.m,v) end
local function axis(u,a) local c,s=math.cos(a),math.sin(a) local q=1-c return {c+u.X*u.X*q,u.X*u.Y*q-u.Z*s,u.X*u.Z*q+u.Y*s,u.Y*u.X*q+u.Z*s,c+u.Y*u.Y*q,u.Y*u.Z*q-u.X*s,u.Z*u.X*q-u.Y*s,u.Z*u.Y*q+u.X*s,c+u.Z*u.Z*q} end
function mt.C.Lerp(a,b,q) local d=mm(tr(a.m),b.m) local c=math.clamp((d[1]+d[5]+d[9]-1)/2,-1,1) local ang=math.acos(c) local m=a.m
	if ang>1e-4 then local u=V3(d[8]-d[6],d[3]-d[7],d[4]-d[2]) if u.Magnitude<1e-4 then u=V3(math.sqrt(math.max(0,(d[1]+1)/2)),math.sqrt(math.max(0,(d[5]+1)/2)),math.sqrt(math.max(0,(d[9]+1)/2))) if d[2]<0 then u=V3(u.X,-u.Y,u.Z) end if d[3]<0 then u=V3(u.X,u.Y,-u.Z) end end m=mm(a.m,axis(u.Unit,ang*q)) end
	return cf(a.Position+(b.Position-a.Position)*q,m) end
local function look(p,q,up) local z=(p-q) z=z.Magnitude<1e-6 and V3(0,0,1) or z.Unit local x=(up or V3(0,1,0)):Cross(z) x=x.Magnitude<1e-6 and V3(1,0,0) or x.Unit local y=z:Cross(x) return cf(p,{x.X,y.X,z.X,x.Y,y.Y,z.Y,x.Z,y.Z,z.Z}) end
local function ang(x,y,z) return cf(V3(),mm(mm(axis(V3(1,0,0),x or 0),axis(V3(0,1,0),y or 0)),axis(V3(0,0,1),z or 0))) end
CFrame={new=function(x,y,z,...) if x==nil then return cf(V3(),ID) elseif isV(x) then if y then return look(x,y) end return cf(x,ID) end return cf(V3(x,y,z),ID) end,Angles=ang,fromEulerAnglesXYZ=ang,lookAt=look,identity=cf(V3(),ID),fromAxisAngle=function(u,a) return cf(V3(),axis(u.Unit,a)) end}
mt.K.__index=mt.K function mt.K.Lerp(a,b,q) return Color3.new(a.R+(b.R-a.R)*q,a.G+(b.G-a.G)*q,a.B+(b.B-a.B)*q) end
Color3={new=function(x,y,z) return setmetatable({R=x or 0,G=y or 0,B=z or 0},mt.K) end} Color3.fromRGB=function(x,y,z) return Color3.new(x/255,y/255,z/255) end Color3.fromHex=function(h) h=h:gsub("#","") return Color3.fromRGB(tonumber(h:sub(1,2),16),tonumber(h:sub(3,4),16),tonumber(h:sub(5,6),16)) end
Color3.fromHSV=function(h,s,v) local function f(n) local k=(n+h*6)%6 return v-v*s*math.max(0,math.min(k,4-k,1)) end return Color3.new(f(5),f(3),f(1)) end
Vector2={new=function(x,y) return {X=x,Y=y} end} UDim2={fromScale=function(x,y) return {x,y} end,new=function(...) return {...} end,fromOffset=function(x,y) return {x,y} end}
Enum=setmetatable({},{__index=function(s,k) local e=setmetatable({},{__index=function(q,n) local v={Name=n,EnumType=k} rawset(q,n,v) return v end}) rawset(s,k,e) return e end})
local pi=math.pi local function bounce(x) local n,d=7.5625,2.75 if x<1/d then return n*x*x elseif x<2/d then x-=1.5/d return n*x*x+.75 elseif x<2.5/d then x-=2.25/d return n*x*x+.9375 end x-=2.625/d return n*x*x+.984375 end
local INS={Linear=function(x) return x end,Quad=function(x) return x*x end,Cubic=function(x) return x^3 end,Quart=function(x) return x^4 end,Quint=function(x) return x^5 end,Sine=function(x) return 1-math.cos(x*pi/2) end,Exponential=function(x) return x<=0 and 0 or 2^(10*(x-1)) end,Circular=function(x) return 1-math.sqrt(1-x*x) end,Back=function(x) return x*x*(2.70158*x-1.70158) end,Bounce=function(x) return 1-bounce(1-x) end,Elastic=function(x) if x<=0 or x>=1 then return x end return -(2^(10*(x-1)))*math.sin((x-1-.075)*(2*pi)/.3) end}
local Tween={GetValue=function(_,x,st,di) local f=INS[st.Name] or error("no easing "..tostring(st.Name)) x=math.clamp(x,0,1) if di.Name=="In" then return f(x) elseif di.Name=="Out" then return 1-f(1-x) end return x<.5 and f(2*x)/2 or 1-f(2-2*x)/2 end}
-- instances: a bag of properties, children, attributes
local P={} local meta={} local function inst(class,name) local o=setmetatable({_c={},_a={},_p={ClassName=class,Name=name or class,Transparency=0,Color=Color3.new(.64,.64,.64),CFrame=CFrame.new(),Size=V3(4,1,2)}},meta) return o end
meta.__index=function(s,k) if P[k] then return P[k] end local v=s._p[k] if v~=nil then return v end if k=="Position" and s._p.CFrame then return s._p.CFrame.Position end for _,c in rawget(s,"_c") do if c._p.Name==k then return c end end return nil end
meta.__newindex=function(s,k,v) if k=="Parent" then local old=s._p.Parent if old then local i=table.find(old._c,s) if i then table.remove(old._c,i) end end if v then table.insert(v._c,s) end elseif k=="CFrame" and getmetatable(v)~=mt.C then error("CFrame expected") elseif k=="Size" and s._p.ClassName=="Part" and not isV(v) then error("Size has to be a Vector3") end s._p[k]=v end
function P.GetChildren(s) return table.clone(s._c) end function P.GetDescendants(s) local o={} local function f(x) for _,c in x._c do table.insert(o,c) f(c) end end f(s) return o end
function P.FindFirstChild(s,n) for _,c in s._c do if c._p.Name==n then return c end end return nil end P.WaitForChild=function(s,n) return P.FindFirstChild(s,n) or error("no child "..n) end
function P.IsA(s,c) return s._p.ClassName==c or (c=="BasePart" and s._p.ClassName=="Part") end function P.FindFirstChildOfClass(s,c) for _,x in s._c do if x._p.ClassName==c then return x end end return nil end
function P.GetAttribute(s,k) return s._a[k] end function P.SetAttribute(s,k,v) s._a[k]=v end function P.Destroy(s) s.Parent=nil end function P.Clone(s) local o=inst(s._p.ClassName) for k,v in s._p do if k~="Parent" then o._p[k]=v end end for _,c in s._c do c:Clone().Parent=o end return o end
Instance={new=function(c,p) local o=inst(c) if p then o.Parent=p end return o end}
workspace=inst("Workspace") workspace._p.CurrentCamera=inst("Camera")
local SV={TweenService=Tween,RunService=inst("RunService"),Lighting=inst("Lighting"),StarterGui=inst("StarterGui")} game={GetService=function(_,n) return SV[n] or error("a skit can't use "..tostring(n)) end}

-- the set of the owner's place, copied from it on Dec 30 2026
do local F=inst("Folder","Skit") F.Parent=workspace F:SetAttribute("Floor",1)
	local function part(name,s,p,hex,g,par,mesh) local o=inst("Part",name) o.Size=V3(table.unpack(s)) o.CFrame=CFrame.new(table.unpack(p)) o.Color=Color3.fromHex(hex) if g then o:SetAttribute("G",g) end if mesh then local m=inst("SpecialMesh") m.MeshType={Name=mesh} m.Scale=V3(1,1,1) m.Parent=o end o.Parent=par or F return o end
	part("Platform",{56,1,34},{0,.5,2},"0d69ac") for i=0,9 do part("Post",{1,4,1},{-27+i*6,3,18.5},"f5cd30",20) end part("Rail",{56,.6,.6},{0,2.8,18.5},"f5cd30",20) part("Rail",{56,.6,.6},{0,4.4,18.5},"f5cd30",20)
	for _,h in {{1,-38,62,24,24,"da8541",{-46,-40,-34},3},{2,-6,74,22,34,"6e99ca",{-13,-7,-1},4},{3,26,64,26,22,"d7c59a",{17,23,29,35},2},{4,58,72,24,30,"c4281c",{50,56,62},4},{5,-70,74,24,30,"d7c59a",{-78,-72,-66},4}} do local g,x,z,w,t,col,wx,rows=table.unpack(h)
		part("House",{w,t,16},{x,t/2,z},col,g) part("Roof",{w+3,2,19},{x,t+1,z},"7b2e2f",g) part("Roof",{w-3,2,13},{x,t+3,z},"7b2e2f",g) for r=0,rows-1 do for _,a in wx do part("Win",{3,3.6,.4},{a,5+7*r,z-8.1},"9fc3e9",g) part("Frame",{3.8,4.4,.3},{a,5+7*r,z-8.05},"f2f3f3",g) end end end
	for _,q in {{11,-22,34,1.1},{12,12,36,1},{13,44,38,1.3},{14,-48,40,1.3},{15,30,30,.8}} do local g,x,z,s=table.unpack(q) part("Trunk",{1.6*s,7*s,1.6*s},{x,3.5*s,z},"694028",g) part("Leaf",{8*s,5*s,8*s},{x,8.5*s,z},"4b974b",g) part("Leaf",{5*s,4*s,5*s},{x,12*s,z},"4b974b",g) end
	local function man(name,x,skin,torso,leg,hat,off,hs) local m=inst("Model",name) m.Parent=F local function q(n,s,dx,y,c,me) return part(n,s,{x+dx,y,1},c,nil,m,me) end q("Torso",{2,2,1},0,2.5,torso) q("Left Arm",{1,2,1},-1.5,2.5,skin) q("Right Arm",{1,2,1},1.5,2.5,skin) q("Left Leg",{1,2,1},-.5,.5,leg) q("Right Leg",{1,2,1},.5,.5,leg) local R=q("HumanoidRootPart",{2,2,1},0,2.5,"a3a2a5") R.Transparency=1
		local H=q("Head",{2,1,1},0,4,skin,name=="Nooby" and "HeadN" or "HeadD") local f=inst("Decal","face") f.Parent=H local ac=inst("Accessory",hat) ac.Parent=m local h=part("Handle",hs,{x,4+off[1],1+off[2]},"a3a2a5",nil,ac,hat) end
	man("Nooby",-4,"f5cd30","4b974b","0d69ac","Cap",{.55,-.1},{1,1,2}) man("Diggy",3,"111111","111111","111111","Bucket",{.6,0},{2.48,2.11,1.64})
end

-- prints one frame: the camera, then every part that can be seen
local f3=function(x) return string.format("%.3f",x) end
function dump(t) local c=workspace.CurrentCamera local q=c.CFrame local o={"@",f3(t),f3(c.FieldOfView)} for _,x in {q.X,q.Y,q.Z} do table.insert(o,f3(x)) end for _,x in q.m do table.insert(o,f3(x)) end print(table.concat(o," "))
	for _,p in workspace.Skit:GetDescendants() do if p._p.ClassName=="Part" and p.Transparency<.98 and p.CFrame.Y>-60 then local s,m=p.Size,p:FindFirstChildOfClass("SpecialMesh") local g=p:FindFirstChildOfClass("SurfaceGui") local l=g and g:FindFirstChildOfClass("TextLabel") local face=p:FindFirstChildOfClass("Decal")
		local sc=m and m.Scale and p._p.Name=="Handle" and m.Scale or V3(1,1,1) local w={p._p.Name=="Handle" and p.Parent.Name or p._p.Name=="Part" and "-" or p._p.Name:gsub(" ","_")..(p.Parent and p.Parent._p.ClassName=="Model" and "."..p.Parent.Name or ""),m and m.MeshType.Name or "Block",f3(s.X*sc.X),f3(s.Y*sc.Y),f3(s.Z*sc.Z),string.format("%02x%02x%02x",math.clamp(p.Color.R*255,0,255)//1,math.clamp(p.Color.G*255,0,255)//1,math.clamp(p.Color.B*255,0,255)//1),f3(p.Transparency),p._p.Material and p._p.Material.Name=="Neon" and "1" or "0",face and f3(face.Transparency) or "-"}
		for _,x in {p.CFrame.X,p.CFrame.Y,p.CFrame.Z} do table.insert(w,f3(x)) end for _,x in p.CFrame.m do table.insert(w,f3(x)) end
		if l then table.insert(w,"|"..string.format("%d %d %d ",g.CanvasSize.X,g.CanvasSize.Y,l.TextSize)..string.format("%02x%02x%02x ",l.TextColor3.R*255//1,l.TextColor3.G*255//1,l.TextColor3.B*255//1)..(l.Text:gsub("\n","\\n"))) end print(table.concat(w," ")) end end end
