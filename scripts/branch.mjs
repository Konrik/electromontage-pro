import {execFileSync} from 'node:child_process'
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','inherit']}).trim()
const slug=process.argv[2]||''
if(!/^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9_-]*$/i.test(slug))throw Error('Use npm run branch -- login/task')
const branch='dev/'+slug.toLowerCase()
if(git('status','--porcelain'))throw Error('Working tree has changes. Finish or preserve your work first.')
git('fetch','--prune','origin')
if(git('branch','--list','--all',branch,'remotes/origin/'+branch))throw Error('Branch exists. Choose a new task name or switch to your existing branch.')
git('switch','--no-track','-c',branch,'origin/main')
console.log(git('status','-sb'))
