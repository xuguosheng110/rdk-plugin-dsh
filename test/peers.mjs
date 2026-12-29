// Used only in the dependency-free test process. Production imports the host packages.
export async function resolve(specifier, context, next) {
  let code
  if (specifier === '@deepseek-ai/dsh-tools') code = 'export const defineTool=options=>options'
  if (specifier === '@deepseek-ai/schemastery')
    code =
      'const field=()=>({min(){return this},max(){return this},step(){return this},default(v){return v}}); export default {number:field,boolean:field,string:field,object:defaults=>input=>({...defaults,...input})}'
  if (code) return { url: 'data:text/javascript,' + encodeURIComponent(code), shortCircuit: true }
  return next(specifier, context)
}
