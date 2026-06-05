import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { OpenAI, OpenAIEmbeddings } from "@langchain/openai";
import { QdrantVectorStore } from "@langchain/qdrant";
import { Queue } from 'bullmq';
import {} from 'openai';



const client=new OpenAI({
  apiKey:process.env.OPENAI_API_KEY,
});

const queue = new Queue("file-upload-queue",{
  connection: {
    host:'localhost',
    port:6379,
  }
});


const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/')
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9)
    cb(null, `${uniqueSuffix}-${file.originalname}`)
  }
});


const upload=multer({storage: storage});
  

const app=express()
app.use(cors({
  origin: "http://localhost:3000",
  methods: ["GET", "POST"],

  
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));



app.get('/',(req,res)=>{
    return res.json({status:'All Good'});
});

app.post('/upload/pdf',upload.single('pdf'),(req,res)=>{
  queue.add('file-ready',JSON.stringify({
    filename:req.file.originalname,
    source:req.file.destination,
    path:req.file.path,
  }))
    return res.json({message:'uploaded'});
});

app.get('/chat',async(req,res)=>{
  const userQuery=req.query.message;
  if (!userQuery) {
  return res.status(400).json({ error: "message query is required" });
}


  const embeddings = new OpenAIEmbeddings({
  model: "text-embedding-3-small",
  apiKey: process.env.OPENAI_API_KEY,
});
  const vectorStore = await QdrantVectorStore.fromExistingCollection(
  embeddings,
  {
    url: 'http://localhost:6333',
    collectionName: 'langchain-testing',
  }
);

  
  const ret=vectorStore.asRetriever({
      k:2,
    });


    const result=await ret.invoke(userQuery);

    const SYSTEM_PROMPT=`you are a helpful assistant for answering question related to gst return filing, you have the following extracted chunks of data as context to answer the question:
    ${JSON.stringify(result)}
     `;

     const chatResult=await client.chat.completions.create({
      model:'gpt-4.1',
      messages:[
        {role:'system',content:SYSTEM_PROMPT},
        {role:'user',content:userQuery},
      ],
     });
    return res.json({message:chatResult.choices[0].message.content,docs:result});

});


app.listen(8000,()=>console.log(`server started on PORT: ${8000}`));