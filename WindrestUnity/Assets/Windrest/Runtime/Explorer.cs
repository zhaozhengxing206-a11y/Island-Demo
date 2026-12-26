using System;
using System.Linq;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;
using static Windrest.IslandData;
using static UnityEngine.Mathf;

namespace Windrest
{
    public sealed partial class IslandGame
    {
        public CharacterController walker {get;private set;}
        public Transform Actor {get;private set;}
        Transform body,armL,armR,legL,legR,scarf;
        readonly Dictionary<string,Transform> tools=new Dictionary<string,Transform>();
        readonly Dictionary<string,AnimationClip> motionClips=new Dictionary<string,AnimationClip>();
        readonly Dictionary<Transform,Vector3> defaultPose=new Dictionary<Transform,Vector3>();
        float phase,stride,swimPhase,landing,airTime;
        bool run,jump,held,above,grounded;
        Vector2 motion;
        Vector3 velocity;
        float yaw,pitch,zoom,boom,vertical,coyote,landYaw,landPitch;
        readonly Queue<string> commands=new Queue<string>();
        InputActionMap bindings;
        InputAction movement,fast,ascend,use;
        public bool SprintHeld=>run;
        public bool Touch {get;set;}

        void InitInput(){
            Touch=Application.isMobilePlatform;
            // Keep the template action map intact. The same intent methods also
            // receive drag, touch stick and on-screen button events.
            bindings=new InputActionMap("Windrest");
            movement=bindings.AddAction("Walk",InputActionType.Value);
            movement.AddCompositeBinding("2DVector").With("Up","<Keyboard>/w").With("Down","<Keyboard>/s")
                .With("Left","<Keyboard>/a").With("Right","<Keyboard>/d");
            movement.AddCompositeBinding("2DVector").With("Up","<Keyboard>/upArrow").With("Down","<Keyboard>/downArrow")
                .With("Left","<Keyboard>/leftArrow").With("Right","<Keyboard>/rightArrow");
            movement.AddBinding("<Gamepad>/leftStick");
            fast=bindings.AddAction("Sprint",InputActionType.Button,"<Keyboard>/shift");
            ascend=bindings.AddAction("Jump",InputActionType.Button,"<Keyboard>/space");
            use=bindings.AddAction("Use",InputActionType.Button,"<Keyboard>/e");
            movement.performed+=MoveIntent;movement.canceled+=MoveIntent;
            fast.performed+=RunIntent;fast.canceled+=RunIntent;
            ascend.performed+=JumpIntent;ascend.canceled+=JumpIntent;
            use.performed+=ActionIntent;use.canceled+=ActionIntent;
            foreach(var x in new[]{"escape:close","tab:bag","i:bag","b:build","t:weather","m:map","h:photo","r:return","f:flight",
                    "q:rotate","1:axe","2:pick","3:berry","4:meal"}){
                var pair=x.Split(':');
                var key=bindings.AddAction("Key_"+pair[0],InputActionType.Button,"<Keyboard>/"+pair[0]);
                key.performed+=_=>commands.Enqueue(pair[1]);
            }
            bindings.Enable();
        }
        void DisposeInput(){
            if(bindings==null)return;
            bindings.Disable();bindings.Dispose();bindings=null;
        }
        void MoveIntent(InputAction.CallbackContext ctx){if(!Paused)MoveInput(ctx.ReadValue<Vector2>(),run);}
        void RunIntent(InputAction.CallbackContext ctx)=>run=ctx.performed;
        void JumpIntent(InputAction.CallbackContext ctx)=>JumpIntent(ctx.performed);
        void ActionIntent(InputAction.CallbackContext ctx)=>UseIntent(ctx.performed);
        public void JumpIntent(bool down){
            above=down;
            if(down&&!Paused){jump=true;Started=true;}
        }
        public void UseIntent(bool down){
            held=down&&!Paused;
            if(held)commands.Enqueue("interact");
        }
        void ReadCommands(){
            while(commands.Count>0){
                string act=commands.Dequeue();
                if(!focused)continue;
                if(Paused&&act!="close"&&act!="bag"&&act!="build"&&act!="weather"&&act!="map"&&
                   !(act=="return"&&Save.Inside&&ui.Page=="map"))continue;
                Command(act);
            }
        }
        void ClearInput(){
            jump=held=run=above=Running=false;motion=Vector2.zero;commands.Clear();
            if(ui)ui.ResetStick();
        }
        void InitHero(){
            var root=Group("Windrest · Scout",transform);
            root.layer=2;
            walker=root.AddComponent<CharacterController>();
            walker.radius=.305f;walker.height=1.46f;walker.center=Vector3.up*.74f;
            walker.slopeLimit=52;walker.stepOffset=.32f;walker.skinWidth=.027f;
            walker.minMoveDistance=0;
            Actor=Spawn("traveler",root.transform).transform;
            Transform Part(string id)=>Actor.GetComponentsInChildren<Transform>(true).First(p=>p.name==id);
            body=Part("Body");armL=Part("ArmL");armR=Part("ArmR");legL=Part("LegL");legR=Part("LegR");scarf=Part("Scarf");
            foreach(var joint in new[]{body,armL,armR,legL,legR,scarf})defaultPose[joint]=joint.localPosition;
            var anim=Actor.GetComponent<Animation>();
            foreach(AnimationState a in anim)motionClips.Add(a.name,a.clip);
            anim.enabled=false;
            foreach(string key in new[]{"axe","pick","hammer"}){
                var tool=Spawn("Tool-"+key,armR).transform;
                tool.localPosition=new Vector3(.06f,-.34f,.03f);
                tool.localScale=Vector3.one*1.17f;
                tools.Add(key,tool);
            }
        }
        public void Warp(Vector3 point,float direction){
            walker.enabled=false;
            walker.transform.position=point+Vector3.up*.058f;
            walker.enabled=true;
            vertical=0;velocity=Vector3.zero;grounded=true;coyote=.09f;
            yaw=direction;Actor.rotation=Face(yaw);
            pitch=Save.Inside?.158f:.135f;zoom=boom=Save.Inside?3.52f:7.25f;
            Flying=false;remaining=0;stride=0;strike=null;
            Actor.gameObject.SetActive(true);
            ClearInput();
            Physics.SyncTransforms();
            walker.Move(Vector3.down*.14f);
            FrameCamera(0,true);
        }
        void ResetCoast(){
            CancelPlan();Save.inside=null;
            Save.x=World.start[0];Save.z=World.start[1];Save.yaw=0;
            SwitchRoom(null);Notice("已回到起点");
        }
        public void Look(Vector2 drag){
            if(Paused)return;
            yaw-=drag.x*.006f;
            pitch=Clamp(pitch-drag.y*.005f,Flying?-1.51f:-.26f,Flying?1.51f:1.03f);
        }
        public void Zoom(float direction){
            if(!Paused&&!Flying)zoom=Clamp(zoom+direction*.5f,Save.Inside?2.25f:3,Save.Inside?5.6f:11);
        }
        void ToggleFlight(){
            if(Save.Inside||remaining>0){Notice("请回到岛上再飞行");return;}
            CancelPlan();ClearInput();
            Flying=!Flying;velocity=Vector3.zero;vertical=0;
            if(Flying){
                landYaw=yaw;landPitch=pitch;view.transform.position+=Vector3.up*1.7f;pitch=.28f;
            }else{yaw=landYaw;pitch=landPitch;}
            Notice(Flying?"自由飞行 · 空格上升，Shift 下降":"已返回步行");
        }
        void MovePlayer(float dt){
            var forward=Direction(yaw);
            var side=Vector3.Cross(Vector3.up,forward);
            var target=forward*motion.y+side*motion.x;
            Running=false;
            if(Flying){
                var aim=Quaternion.Euler(pitch*Rad2Deg,-yaw*Rad2Deg,0);
                view.transform.rotation=aim;
                var flight=aim*Vector3.forward*motion.y+side*motion.x+Vector3.up*((above?1:0)-(run?1:0));
                var eye=view.transform.position+Vector3.ClampMagnitude(flight,1)*dt*10;
                eye.x=Clamp(eye.x,-105,105);eye.z=Clamp(eye.z,-105,105);
                eye.y=Clamp(eye.y,Max(.65f,Ground(eye.x,-eye.z).y+.69f),112);
                view.transform.position=eye;jump=false;return;
            }
            Running=run&&!exhausted&&Save.energy>0&&remaining<=0&&target.sqrMagnitude>.01f;
            target*=Swimming?(Running?3.95f:2.42f):Running?(Save.Inside?5.8f:7.35f):Placing?2.45f:4.1f;
            if(remaining>0){
                velocity=Vector3.zero;
                if(strike!=null){
                    var toward=strike.live.transform.position-Position;toward.y=0;
                    velocity=toward.normalized*Clamp((toward.magnitude-strike.site.r-.68f)/Max(dt,.001f),0,4.45f);
                }
            }else velocity=Vector3.Lerp(velocity,target,1-Exp(-dt*15));
            if(velocity.sqrMagnitude>.01f)Actor.rotation=Quaternion.Slerp(Actor.rotation,Quaternion.LookRotation(velocity),1-Exp(-dt*16));
            if(jump&&coyote>0&&!Placing&&!Swimming&&remaining<=0){
                vertical=7.65f;coyote=0;grounded=false;sound.Play("jump");
            }
            jump=false;
            int steps=Max(1,CeilToInt(dt*60));
            for(int i=0;i<steps;i++){
                float step=dt/steps;
                if(grounded&&vertical<0)vertical=-3.2f;
                vertical=Max(-30,vertical-21.5f*step);
                var delta=(velocity+Vector3.up*vertical)*step;
                if(!Save.Inside){
                    Vector3 dest=Position+delta;
                    float bound=World.Edge(dest.x,-dest.z,true);
                    if(bound>1){delta.x=5+(dest.x-5)/bound-Position.x;delta.z=dest.z/bound-Position.z;}
                }
                var flags=walker.Move(delta);
                if((flags&CollisionFlags.Above)!=0&&vertical>0)vertical=0;
                bool down=(flags&CollisionFlags.Below)!=0;
                if(!down&&grounded&&vertical<=0&&Physics.Raycast(Position+Vector3.up*.075f,Vector3.down,out var stepHit,.29f,WorldLayers)){
                    walker.Move(Vector3.down*(stepHit.distance+.01f));down=walker.isGrounded;
                }
                if(down&&!grounded&&airTime>.11f){landing=.13f;sound.Play("land");}
                grounded=down;
                coyote=grounded?.09f:coyote-step;airTime=grounded?0:airTime+step;
            }
            if(Position.y<(Save.Inside?-3:-1.25f)){
                if(Save.Inside)Warp(Point(Room.spawn),0);else ResetCoast();
            }
            if(Swimming&&Placing)CancelPlan();
        }
        float Clearance(Vector3 origin,Vector3 dir,float range){
            if(Physics.SphereCast(origin,.21f,dir,out var hit,range,WorldLayers,QueryTriggerInteraction.Ignore))
                return Max(.04f,hit.distance-.045f);
            return range;
        }
        void FrameCamera(float dt,bool cut){
            if(Flying)return;
            var aim=Quaternion.Euler((Placing?Max(pitch,.71f):pitch)*Rad2Deg,-yaw*Rad2Deg,0);
            var back=aim*Vector3.back;
            float distance=Placing?Max(7,zoom):zoom;
            float height=Save.Inside?1.31f:Swimming?Min(1.55f,zoom*.235f):
                Min(1.17f+zoom*.175f,.225f*zoom+.81f*WeatherBook.Smooth(zoom,3.2f,7.25f));
            var pivot=Position+Vector3.up*height;
            if(Placing)pivot+=Direction(yaw)*.85f;
            float wanted=distance;
            if(Save.Inside)wanted=Clearance(pivot,back,distance);
            else if(Distance(Position,World.tower[0],World.tower[2])<18&&
                Physics.SphereCast(pivot,.18f,back,out var hit,distance,1<<0)&&hit.transform.name.StartsWith("Beacon"))
                wanted=Max(3,hit.distance-.24f);
            boom=cut||wanted<boom?wanted:Lerp(boom,wanted,1-Exp(-dt*9));
            view.fieldOfView=(Save.Inside?65:55)+Max(0,1-view.aspect)*18+(Running?1.5f:0);
            bool visible=!Save.Inside||boom>(Actor.gameObject.activeSelf?1.29f:1.53f);
            if(Actor.gameObject.activeSelf!=visible)Actor.gameObject.SetActive(visible);
            Vector3 pos=pivot+back*(visible?boom:.02f);
            if(Save.Inside){
                if(visible){
                    Vector3 right=aim*Vector3.right;
                    pos+=right*Clearance(pos,right,Min(.77f,boom*.23f)*Min(1,view.aspect*.82f));
                }
                view.transform.SetPositionAndRotation(pos,aim);
            }else{
                pos.y=Max(pos.y,Max(.39f,Ground(pos.x,-pos.z).y+.43f));
                view.transform.SetPositionAndRotation(pos,Quaternion.LookRotation(pivot-pos));
            }
        }
        void AnimateHero(float dt){
            string gear=Placing?"hammer":Save.tool;
            foreach(var kv in tools){
                bool shown=!Save.Inside&&!Swimming&&kv.Key==gear&&(strike==null||strike.site.tool!=null);
                if(kv.Value.gameObject.activeSelf!=shown)kv.Value.gameObject.SetActive(shown);
            }
            float speed=Flying?0:velocity.magnitude;
            float old=phase;
            phase+=dt*speed*2.65f;
            if(grounded&&speed>1.4f&&!Swimming&&FloorToInt(phase/PI)!=FloorToInt(old/PI))sound.Play("step");
            stride=Lerp(stride,grounded?Min(1,speed*.18f):0,1-Exp(-dt*14));
            foreach(var pair in defaultPose){
                pair.Key.localPosition=pair.Value;pair.Key.localRotation=Quaternion.identity;
            }
            float u=1-remaining/.58f;
            float grip=1.29f;
            Actor.localPosition=Vector3.zero;
            if(remaining>0){
                var clip=motionClips["Chop"];
                clip.SampleAnimation(Actor.gameObject,clip.length*u);
                // Roll the wrist forward during the backswing so the blade
                // clears the hat before rotating into the trunk.
                float impact=WeatherBook.Smooth(u,.31f,.55f);
                grip+=1.09f*WeatherBook.Smooth(u,0,.31f)*(1-impact)
                    +.52f*impact*(1-WeatherBook.Smooth(u,.68f,1));
            }else if(Swimming){
                // Follow the same swell as Horizon.shader, independently of
                // the character controller walking on the submerged shelf.
                float roll=Sin(Position.x*.33f+Position.z*.68f+Elapsed*1.7f+travel*.4f)
                    +.55f*Sin(-Position.x*.71f-Position.z*.25f+Elapsed*2);
                Actor.localPosition=Vector3.up*(roll*(.014f+.115f*air.wind)-.627f-Position.y);
                swimPhase+=dt*(speed>.2f?1:.37f);
                var clip=motionClips["Swim"];
                clip.SampleAnimation(Actor.gameObject,swimPhase%clip.length);
            }else if(Running&&grounded){
                var clip=motionClips["Run"];
                clip.SampleAnimation(Actor.gameObject,Repeat(phase/(PI*2),1)*clip.length);
            }else{
                float swing=Sin(phase)*.92f*stride;
                legL.localRotation=Quaternion.Euler(-(grounded?swing:.65f)*Rad2Deg,0,0);
                legR.localRotation=Quaternion.Euler((grounded?swing:.38f)*Rad2Deg,0,0);
                armL.localRotation=Quaternion.Euler(swing*.75f*Rad2Deg,0,grounded?-2:-63);
                armR.localRotation=Quaternion.Euler(-swing*.75f*Rad2Deg,0,grounded?2:63);
                var rise=Vector3.up*(.021f*Sin(Elapsed*2.8f)+.059f*stride*Abs(Sin(phase)));
                body.localPosition+=rise;armL.localPosition+=rise;armR.localPosition+=rise;
                body.localRotation=Quaternion.Euler(6.59f*stride,0,2*Cos(phase)*stride);
                scarf.localRotation=Quaternion.Euler(0,-12.6f*Sin(Elapsed*4.5f+phase*.2f),6.5f*Sin(Elapsed*5.5f)+11*stride);
            }
            landing=Max(0,landing-dt);
            float squash=.07f*Sin(PI*landing/.13f);
            Actor.localScale=new Vector3(1+squash*.45f,1-squash,1+squash*.45f);
            tools[gear].localRotation=Quaternion.Euler(grip*Rad2Deg,0,-12.6f);
        }
    }
}
