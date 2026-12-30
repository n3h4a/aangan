import {expect,test} from "@playwright/test";
import axe from "axe-core";

for(const url of ["family","parent","parent&lang=hi"]){
 test("Accessible dashboard · "+url,async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/?start="+url);
  await page.getByRole("heading",{level:1}).waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.addScriptTag({content:axe.source});
  const findings=await page.evaluate(async()=>{
    const report=await (window as Window & {axe:typeof axe}).axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}});
    return report.violations.map(v=>[v.id,v.nodes.slice(0,6).map(n=>[n.target,n.failureSummary])]);
  });
  console.log("SCAN",url,JSON.stringify(findings));
  expect(findings).toEqual([]);
 })
}
