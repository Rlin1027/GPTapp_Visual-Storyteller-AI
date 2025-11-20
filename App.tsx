import React, { useState, useRef, useEffect } from 'react';
import { LoadingStage, GeneratedContent } from './types';
import { generateStoryFromImage, generateSpeech } from './services/geminiService';
import { fileToBase64, decodeBase64, decodeAudioData } from './utils/audioUtils';
import { UploadIcon, PlayIcon, StopIcon, SparklesIcon } from './components/Icons';

const App: React.FC = () => {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [generatedContent, setGeneratedContent] = useState<GeneratedContent | null>(null);
  const [loadingStage, setLoadingStage] = useState<LoadingStage>(LoadingStage.IDLE);
  const [error, setError] = useState<string | null>(null);
  
  // Audio state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  
  // Refs for audio handling
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize AudioContext on user interaction if needed, though often done lazily
  useEffect(() => {
    return () => {
      // Cleanup audio on unmount
      if (audioSourceRef.current) {
        audioSourceRef.current.stop();
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
      }
    };
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImageFile(file);
      
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
        setGeneratedContent(null);
        setError(null);
        setLoadingStage(LoadingStage.IDLE);
        stopAudio();
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGenerateStory = async () => {
    if (!imageFile) return;
    
    setLoadingStage(LoadingStage.ANALYZING);
    setError(null);
    
    try {
      // Convert file to base64
      const base64 = await fileToBase64(imageFile);
      
      setLoadingStage(LoadingStage.WRITING);
      
      const content = await generateStoryFromImage(base64, imageFile.type);
      setGeneratedContent(content);
      setLoadingStage(LoadingStage.COMPLETE);
    } catch (err) {
      setError("Failed to create a story. Please try a different image.");
      setLoadingStage(LoadingStage.ERROR);
    }
  };

  const stopAudio = () => {
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch (e) { 
        // ignore if already stopped 
      }
      audioSourceRef.current = null;
    }
    setIsPlaying(false);
  };

  const handleReadAloud = async () => {
    if (!generatedContent?.story) return;
    
    // Toggle off if playing
    if (isPlaying) {
      stopAudio();
      return;
    }

    setIsGeneratingAudio(true);
    try {
      const base64Audio = await generateSpeech(generatedContent.story);
      
      if (!base64Audio) {
        throw new Error("No audio data returned");
      }

      // Setup Audio Context if not exists
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      
      // Resume if suspended (browser autoplay policy)
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }

      const audioBytes = decodeBase64(base64Audio);
      const audioBuffer = await decodeAudioData(audioBytes, audioContextRef.current, 24000);

      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      
      source.onended = () => {
        setIsPlaying(false);
        audioSourceRef.current = null;
      };

      audioSourceRef.current = source;
      source.start(0);
      setIsPlaying(true);
    } catch (err) {
      console.error(err);
      setError("Failed to generate or play audio.");
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f5f2] text-slate-800 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-600 rounded-full flex items-center justify-center text-white">
              <SparklesIcon />
            </div>
            <h1 className="text-xl font-semibold tracking-tight font-serif text-stone-900">Visual Storyteller</h1>
          </div>
          <div className="text-xs font-medium text-stone-500 uppercase tracking-wider">
            Powered by Gemini 3 & 2.5
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto px-4 py-8 w-full">
        
        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
            {error}
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-8 items-start">
          
          {/* Left Column: Image Upload */}
          <div className="space-y-6">
            <div 
              className={`
                relative aspect-[4/3] rounded-xl overflow-hidden border-2 border-dashed 
                transition-colors duration-200 group cursor-pointer
                ${imagePreview ? 'border-transparent shadow-lg' : 'border-stone-300 hover:border-indigo-400 bg-white'}
              `}
              onClick={() => fileInputRef.current?.click()}
            >
              {imagePreview ? (
                <>
                  <img 
                    src={imagePreview} 
                    alt="Uploaded scene" 
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="text-white font-medium bg-black/50 px-4 py-2 rounded-full backdrop-blur-sm">
                      Change Image
                    </span>
                  </div>
                </>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-stone-400 p-6 text-center">
                  <UploadIcon />
                  <p className="mt-3 text-sm font-medium text-stone-600">Click to upload an image</p>
                  <p className="mt-1 text-xs text-stone-400">Supports JPG, PNG</p>
                </div>
              )}
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileSelect} 
                className="hidden" 
                accept="image/*"
              />
            </div>

            <button
              onClick={handleGenerateStory}
              disabled={!imageFile || loadingStage !== LoadingStage.IDLE}
              className={`
                w-full py-3 px-4 rounded-lg font-semibold shadow-sm transition-all
                flex items-center justify-center gap-2
                ${!imageFile 
                  ? 'bg-stone-200 text-stone-400 cursor-not-allowed' 
                  : loadingStage !== LoadingStage.IDLE 
                    ? 'bg-indigo-100 text-indigo-700 cursor-wait'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white hover:shadow-md'
                }
              `}
            >
              {loadingStage === LoadingStage.IDLE && "Write Story"}
              {loadingStage === LoadingStage.ANALYZING && "Analyzing Scene..."}
              {loadingStage === LoadingStage.WRITING && "Creating Content..."}
              {loadingStage === LoadingStage.COMPLETE && "Regenerate Story"}
              {loadingStage === LoadingStage.ERROR && "Try Again"}
            </button>
          </div>

          {/* Right Column: Story & Character */}
          <div className="relative min-h-[300px]">
            {generatedContent ? (
              <div className="bg-white p-8 rounded-xl shadow-sm border border-stone-100 relative animate-in fade-in slide-in-from-bottom-4 duration-700">
                {/* Story Section */}
                <div className="prose prose-stone font-serif leading-relaxed text-lg text-stone-800">
                  <p>
                    <span className="text-4xl float-left mr-2 mt-[-6px] font-bold text-indigo-600">
                      {generatedContent.story.charAt(0)}
                    </span>
                    {generatedContent.story.slice(1)}
                  </p>
                </div>

                {/* Audio Control */}
                <div className="mt-6 flex items-center justify-end">
                  <button
                    onClick={handleReadAloud}
                    disabled={isGeneratingAudio}
                    className={`
                      flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-all
                      ${isPlaying 
                        ? 'bg-red-50 text-red-600 hover:bg-red-100' 
                        : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                      }
                    `}
                  >
                    {isGeneratingAudio ? (
                      <span className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce"></span>
                        <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce delay-75"></span>
                        <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce delay-150"></span>
                      </span>
                    ) : isPlaying ? (
                      <>
                        <StopIcon /> Stop Reading
                      </>
                    ) : (
                      <>
                        <PlayIcon /> Read Aloud
                      </>
                    )}
                  </button>
                </div>

                {/* Character Profile Section */}
                <div className="mt-8 pt-6 border-t border-stone-100">
                   <div className="bg-indigo-50/50 rounded-lg p-5 border border-indigo-100/50">
                      <h3 className="text-xs font-bold uppercase tracking-widest text-indigo-900 mb-4 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></div>
                        Protagonist Profile
                      </h3>
                      <div className="space-y-4">
                        <div>
                          <span className="text-[10px] font-bold text-indigo-400 uppercase block mb-0.5">Name</span>
                          <span className="text-xl font-serif font-medium text-indigo-950">{generatedContent.character.name}</span>
                        </div>
                        <div className="grid grid-cols-1 gap-3">
                            <div>
                              <span className="text-[10px] font-bold text-indigo-400 uppercase block mb-0.5">Key Trait</span>
                              <span className="text-sm text-indigo-900/80 leading-snug">{generatedContent.character.trait}</span>
                            </div>
                            <div>
                              <span className="text-[10px] font-bold text-indigo-400 uppercase block mb-0.5">Motivation</span>
                              <span className="text-sm text-indigo-900/80 leading-snug">{generatedContent.character.motivation}</span>
                            </div>
                        </div>
                      </div>
                    </div>
                </div>

              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center p-8 border-2 border-dashed border-stone-200 rounded-xl text-stone-400 bg-stone-50/50">
                {loadingStage === LoadingStage.ANALYZING || loadingStage === LoadingStage.WRITING ? (
                  <div className="text-center space-y-4">
                    <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto"></div>
                    <p className="text-sm font-medium text-stone-500 animate-pulse">
                      {loadingStage === LoadingStage.ANALYZING ? "Studying the details..." : "Weaving the narrative..."}
                    </p>
                  </div>
                ) : (
                  <>
                    <span className="text-4xl mb-4 opacity-20">✎</span>
                    <p className="text-center font-serif italic">
                      "Upload an image to let the AI discover its story."
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
          
        </div>
      </main>
      
      <footer className="border-t border-stone-200 bg-white py-6 mt-auto">
        <div className="max-w-4xl mx-auto px-4 text-center text-stone-400 text-sm">
          <p>&copy; {new Date().getFullYear()} Visual Storyteller AI. Built with React & Gemini.</p>
        </div>
      </footer>
    </div>
  );
};

export default App;
