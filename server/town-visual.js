// Authored test city, assembled from real DAT objects; not the original Tibia map.
// Visible walls stay clear of the temple spawn; this is a visual layer, not TFS collision data.
export function townCell(area,x,y){
 if(area.route)return null;
 for(const [name,[cx,cy]] of Object.entries(area.services)){
  const dx=x-cx,dy=y-cy;
  const temple=name==='temple',rx=temple?4:3,ry=temple?4:3;
  if(Math.abs(dx)>rx||Math.abs(dy)>ry)continue;
  let floor=temple?174:166,objects=[];
  if(dy===-ry&&dx===-rx)objects.push(537);
  else if(dy===-ry)objects.push(535);
  else if(dx===-rx)objects.push(534);
  else if(dx===rx&&dy!==ry)objects.push(534);
  else if(dy===ry&&Math.abs(dx)>1)objects.push(535);
  if(temple&&dx===0&&dy<0&&dy>-ry)floor=176;
  if(temple&&dx===0&&dy===-2)objects.push(1151);
  if(!temple&&dy===-ry+1&&dx===1)objects.push(name==='depot'?1106:name==='forge'?1124:1189);
  if(!temple&&dy===-ry+2&&dx===-1)objects.push(1104);
  return {floor,objects};
 }
 return null;
}
