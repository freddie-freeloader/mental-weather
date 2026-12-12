module Customize exposing (Model, Msg, boot, replaceInvites, replaceQuestions, update, view)

import Dict exposing (Dict)
import Html exposing (Html, button, div, h2, h3, input, label, li, option, p, section, select, text, textarea, ul)
import Html.Attributes exposing (attribute, checked, class, disabled, for, id, maxlength, placeholder, selected, type_, value)
import Html.Events exposing (on, onCheck, onClick, onInput)
import Intent
import Json.Decode as Decode
import Json.Encode as Encode
import World exposing (EditorQuestion, InviteItem)


type alias Model =
    { morning : List EditorQuestion
    , evening : List EditorQuestion
    , kind : String
    , draftLabel : String
    , draftSection : String
    , draftKind : String
    , draftMin : String
    , draftMax : String
    , draftStep : String
    , titles : Dict String String
    , enabled : Bool
    , items : List InviteItem
    , custom : List String
    , permission : String
    , typesOpen : Bool
    , wordsOpen : Maybe String
    }


type Msg
    = SetKind String
    | DraftLabel String
    | DraftSection String
    | DraftKind String
    | DraftMin String
    | DraftMax String
    | DraftStep String
    | Add
    | Reset
    | Retitle String String
    | CommitTitle String String
    | Relabel String String
    | Show String Bool
    | Move String Int
    | Delete String
    | ToggleInvites Bool
    | AddInvite
    | RemoveInvite String
    | SetTime String String
    | ToggleDay String Int
    | SetWords String String
    | ToggleTypes
    | PickKind String
    | ToggleWords String
    | SetCustom String String
    | SetActive String Bool
    | SetNotify String Bool


boot : World.World -> Model
boot world =
    { morning = world.questions.morning
    , evening = world.questions.evening
    , kind = "morning"
    , draftLabel = ""
    , draftSection = ""
    , draftKind = "slider"
    , draftMin = "0"
    , draftMax = "4"
    , draftStep = "1"
    , titles = Dict.empty
    , enabled = world.invitations.enabled
    , items = world.invitations.items
    , custom = []
    , permission = ""
    , typesOpen = False
    , wordsOpen = Nothing
    }


replaceQuestions : World.World -> Model -> Model
replaceQuestions world model =
    { model | morning = world.questions.morning, evening = world.questions.evening, draftLabel = "" }


replaceInvites : World.World -> Model -> Model
replaceInvites world model =
    { model | enabled = world.invitations.enabled, items = world.invitations.items }


update : Model -> Msg -> ( Model, Maybe Encode.Value )
update model msg =
    case msg of
        SetKind kind ->
            ( { model | kind = kind }, Nothing )

        DraftLabel value ->
            ( { model | draftLabel = value }, Nothing )

        DraftSection value ->
            ( { model | draftSection = value }, Nothing )

        DraftKind value ->
            ( { model | draftKind = value }, Nothing )

        DraftMin value ->
            ( { model | draftMin = value }, Nothing )

        DraftMax value ->
            ( { model | draftMax = value }, Nothing )

        DraftStep value ->
            ( { model | draftStep = value }, Nothing )

        Add ->
            ( model
            , Just
                (Intent.tag "addQuestion"
                    [ ( "kind", Encode.string model.kind )
                    , ( "label", Encode.string model.draftLabel )
                    , ( "section", Encode.string model.draftSection )
                    , ( "type", Encode.string model.draftKind )
                    , ( "min", Encode.string model.draftMin )
                    , ( "max", Encode.string model.draftMax )
                    , ( "step", Encode.string model.draftStep )
                    ]
                )
            )

        Reset ->
            ( model, Just (Intent.tag "resetQuestionnaire" [ ( "kind", Encode.string model.kind ) ]) )

        Retitle title next ->
            ( { model | titles = Dict.insert title next model.titles }, Nothing )

        CommitTitle from next ->
            let
                trimmed =
                    String.trim next
            in
            if trimmed == "" || trimmed == from then
                ( { model | titles = Dict.remove from model.titles }, Nothing )

            else
                save { model | titles = Dict.remove from model.titles } (renameSection model.kind from trimmed model)

        Relabel questionId next ->
            save model (mapQuestion model.kind questionId (\q -> { q | label = next }) model)

        Show questionId on ->
            save model (mapQuestion model.kind questionId (\q -> { q | hidden = not on }) model)

        Move questionId dir ->
            save model (moveQuestion model.kind questionId dir model)

        Delete questionId ->
            save model (filterQuestion model.kind (\q -> q.id /= questionId) model)

        ToggleInvites on ->
            let
                next =
                    { model | enabled = on }
            in
            ( next, Just (encodeInvites next) )

        AddInvite ->
            ( model, Just (Intent.tag "addInvitation" []) )

        RemoveInvite inviteId ->
            ( model, Just (Intent.tag "removeInvitation" [ ( "id", Encode.string inviteId ) ]) )

        SetTime inviteId next ->
            if validTime next then
                saveInvite model (mapInvite inviteId (\item -> { item | time = next }) model)

            else
                ( model, Nothing )

        ToggleDay inviteId day ->
            saveInvite model (mapInvite inviteId (\item -> { item | days = toggle day item.days }) model)

        ToggleTypes ->
            ( { model | typesOpen = not model.typesOpen }, Nothing )

        PickKind kind ->
            ( { model | draftKind = kind, typesOpen = False }, Nothing )

        ToggleWords inviteId ->
            ( { model
                | wordsOpen =
                    if model.wordsOpen == Just inviteId then
                        Nothing

                    else
                        Just inviteId
              }
            , Nothing
            )

        SetWords inviteId choice ->
            if choice == "custom" then
                ( { model | wordsOpen = Nothing, custom = inviteId :: List.filter (\id -> id /= inviteId) model.custom }, Nothing )

            else
                let
                    cleared =
                        { model | wordsOpen = Nothing, custom = List.filter (\id -> id /= inviteId) model.custom }
                in
                saveInvite cleared
                    (mapInvite inviteId
                        (\item ->
                            { item
                                | message =
                                    if choice == defaultMessage then
                                        ""

                                    else
                                        choice
                            }
                        )
                        cleared
                    )

        SetCustom inviteId next ->
            saveInvite model (mapInvite inviteId (\item -> { item | message = String.left 400 next }) model)

        SetActive inviteId on ->
            saveInvite model (mapInvite inviteId (\item -> { item | enabled = on }) model)

        SetNotify inviteId on ->
            ( model, Just (Intent.tag "inviteNotify" [ ( "id", Encode.string inviteId ), ( "on", Encode.bool on ) ]) )


save : Model -> Model -> ( Model, Maybe Encode.Value )
save _ next =
    ( next, Just (encodeQuestions next) )


saveInvite : Model -> Model -> ( Model, Maybe Encode.Value )
saveInvite _ next =
    ( next, Just (encodeInvites next) )


view : String -> Model -> Html Msg
view editorNote model =
    div [ class "customize-page" ]
        [ invitations model
        , editor editorNote model
        ]


invitations : Model -> Html Msg
invitations model =
    section [ class "page", attribute "data-testid" "gentle-invitations", attribute "aria-labelledby" "gentle-invitations-title" ]
        [ h2 [ id "gentle-invitations-title" ] [ text "Gentle invitations" ]
        , p [ class "quiet" ] [ text "A quiet door, only if you want it. Off until you turn it on. Nothing here counts days or insists." ]
        , p [ class "quiet", attribute "data-testid" "invitation-notify-note" ]
            [ text "Phone notifications may only appear while Pansies is open or was used recently." ]
        , switch_ "Invitations on" model.enabled ToggleInvites
        , if model.permission == "" then
            text ""

          else
            p [ class "quiet", attribute "role" "status" ] [ text model.permission ]
        , if List.isEmpty model.items then
            p [ class "quiet" ] [ text "No invitations yet. You can add one if you'd like." ]

          else
            div [ class "stack" ] (List.map (inviteRow model) model.items)
        , button [ type_ "button", class "btn", onClick AddInvite ] [ text "Add an invitation" ]
        ]


inviteRow : Model -> InviteItem -> Html Msg
inviteRow model item =
    let
        custom =
            List.member item.id model.custom || wordsChoice item.message == "custom"

        choice =
            if custom then
                "custom"

            else
                wordsChoice item.message
    in
    div [ class "invite-row", attribute "data-testid" "invitation-row" ]
        [ label [ class "lbl" ]
            [ text "Time"
            , input
                [ type_ "text"
                , id ("invitation-time-" ++ item.id)
                , value item.time
                , onInput (SetTime item.id)
                ]
                []
            ]
        , p [ class "lbl" ] [ text "Days" ]
        , div [ class "choices", attribute "role" "group", attribute "aria-label" "Days" ] (List.map (dayButton item) days)
        , label [ class "lbl", for ("words-" ++ item.id) ] [ text "Words" ]
        , button
            [ type_ "button"
            , id ("words-" ++ item.id)
            , class "field menu-button"
            , attribute "role" "combobox"
            , attribute "aria-label" "Words"
            , attribute "aria-expanded"
                (if model.wordsOpen == Just item.id then
                    "true"

                 else
                    "false"
                )
            , onClick (ToggleWords item.id)
            ]
            [ text
                (if choice == "custom" then
                    "Your own words"

                 else
                    choice
                )
            ]
        , if model.wordsOpen == Just item.id then
            div [ class "menu", attribute "role" "listbox" ]
                (List.map (wordOption item.id choice) presets
                    ++ [ wordButton item.id "custom" "Your own words" (choice == "custom") ]
                )

          else
            text ""
        , if choice == "custom" then
            label [ class "lbl" ]
                [ text "Your words"
                , textarea [ value item.message, maxlength 400, onInput (SetCustom item.id) ] []
                ]

          else
            text ""
        , div [ class "row" ]
            [ switch_ "Active" item.enabled (SetActive item.id)
            , switch_ "Quiet phone notification" item.notify (SetNotify item.id)
            , button
                [ type_ "button"
                , class "btn btn-ghost"
                , attribute "aria-label" ("Remove invitation: " ++ inviteWords item.message)
                , attribute "data-testid" "invitation-remove"
                , onClick (RemoveInvite item.id)
                ]
                [ text "Remove" ]
            ]
        , if not item.enabled then
            p [ class "quiet" ] [ text "Paused. It stays quiet." ]

          else
            text ""
        , if List.isEmpty item.days then
            p [ class "quiet" ] [ text "No days selected, so this one stays quiet." ]

          else
            text ""
        ]


days : List ( Int, String, String )
days =
    [ ( 0, "Su", "Sunday" )
    , ( 1, "Mo", "Monday" )
    , ( 2, "Tu", "Tuesday" )
    , ( 3, "We", "Wednesday" )
    , ( 4, "Th", "Thursday" )
    , ( 5, "Fr", "Friday" )
    , ( 6, "Sa", "Saturday" )
    ]


dayButton : InviteItem -> ( Int, String, String ) -> Html Msg
dayButton item ( day, short, long ) =
    let
        on =
            List.member day item.days
    in
    button
        [ type_ "button"
        , class "choice"
        , attribute "aria-pressed"
            (if on then
                "true"

             else
                "false"
            )
        , attribute "aria-label" long
        , onClick (ToggleDay item.id day)
        ]
        [ text short ]


typeLabel : String -> String
typeLabel kind =
    case kind of
        "number" ->
            "Number"

        "text" ->
            "Short text"

        "textarea" ->
            "Long text"

        _ ->
            "Slider"


kindOption : String -> String -> String -> Html Msg
kindOption kind label selectedKind =
    wordButton "" kind label (selectedKind == kind)


wordOption : String -> String -> String -> Html Msg
wordOption inviteId choice preset =
    wordButton inviteId preset preset (choice == preset)


wordButton : String -> String -> String -> Bool -> Html Msg
wordButton inviteId value label picked =
    button
        [ type_ "button"
        , attribute "role" "option"
        , attribute "aria-selected"
            (if picked then
                "true"

             else
                "false"
            )
        , onClick
            (if inviteId == "" then
                PickKind value

             else
                SetWords inviteId value
            )
        ]
        [ text label ]


wordsChoice : String -> String
wordsChoice message =
    let
        trimmed =
            String.trim message
    in
    if trimmed == "" then
        defaultMessage

    else if List.member message presets || List.member trimmed presets then
        if List.member message presets then
            message

        else
            trimmed

    else
        "custom"


defaultMessage : String
defaultMessage =
    "Pansies is here if you'd like to jot something down 🌸"


presets : List String
presets =
    [ defaultMessage
    , "A quiet moment is here, if you want it."
    , "Nothing is asked of you. A few words are welcome, if they feel easy."
    , "If it feels okay, you could leave a small note."
    ]


inviteWords : String -> String
inviteWords message =
    if String.trim message == "" then
        defaultMessage

    else
        String.trim message


editor : String -> Model -> Html Msg
editor editorNote model =
    let
        list =
            current model
    in
    div [ attribute "data-testid" "questionnaire-editor", class "page" ]
        [ h2 [] [ text "Customize questions" ]
        , p [ class "notice-inline" ] [ text ("Hidden questions keep their saved answers. " ++ editorNote) ]
        , div [ class "choices" ]
            [ button [ type_ "button", class "choice", pressed (model.kind == "morning"), onClick (SetKind "morning") ] [ text "Morning" ]
            , button [ type_ "button", class "choice", pressed (model.kind == "evening"), onClick (SetKind "evening") ] [ text "Evening" ]
            ]
        , div [ class "stack" ] (List.map (sectionBlock model) (sections list))
        , div [ class "sheet stack" ]
            [ h3 [] [ text "Add question" ]
            , label [ class "lbl" ] [ text "Question", input [ value model.draftLabel, onInput DraftLabel ] [] ]
            , label [ class "lbl" ] [ text "Section", input [ value model.draftSection, placeholder "Custom", onInput DraftSection ] [] ]
            , label [ class "lbl", for "question-type" ] [ text "Type" ]
            , button
                [ type_ "button"
                , id "question-type"
                , class "field menu-button"
                , attribute "role" "combobox"
                , attribute "aria-label" "Type"
                , attribute "aria-controls" "question-type-list"
                , attribute "aria-expanded"
                    (if model.typesOpen then
                        "true"

                     else
                        "false"
                    )
                , onClick ToggleTypes
                ]
                [ text (typeLabel model.draftKind) ]
            , if model.typesOpen then
                div [ id "question-type-list", class "menu", attribute "role" "listbox" ]
                    [ kindOption "slider" "Slider" model.draftKind
                    , kindOption "number" "Number" model.draftKind
                    , kindOption "text" "Short text" model.draftKind
                    , kindOption "textarea" "Long text" model.draftKind
                    ]

              else
                text ""
            , if model.draftKind == "slider" || model.draftKind == "number" then
                div [ class "row" ]
                    [ label [ class "lbl" ] [ text "Min", input [ value model.draftMin, onInput DraftMin ] [] ]
                    , label [ class "lbl" ] [ text "Max", input [ value model.draftMax, onInput DraftMax ] [] ]
                    , label [ class "lbl" ] [ text "Step", input [ value model.draftStep, onInput DraftStep ] [] ]
                    ]

              else
                text ""
            , div [ class "row" ]
                [ button [ type_ "button", class "btn btn-primary", disabled (String.trim model.draftLabel == ""), onClick Add ] [ text "Add question" ]
                , button [ type_ "button", class "btn", onClick Reset ] [ text ("Reset " ++ model.kind ++ " to defaults") ]
                ]
            ]
        ]


sectionBlock : Model -> ( String, List EditorQuestion ) -> Html Msg
sectionBlock model ( title, questions ) =
    div [ class "sheet stack" ]
        [ label [ class "lbl" ]
            [ text "Section title"
            , input
                [ value (Dict.get title model.titles |> Maybe.withDefault title)
                , onInput (Retitle title)
                , onBlur (CommitTitle title (Dict.get title model.titles |> Maybe.withDefault title))
                ]
                []
            ]
        , ul [ class "plain-list" ] (List.map (questionRow model) questions)
        ]


questionRow : Model -> EditorQuestion -> Html Msg
questionRow _ question =
    li [ class "question-row" ]
        [ label [ class "lbl grow" ]
            [ text
                (question.kind
                    ++ (if question.builtin then
                            ""

                        else
                            " (custom)"
                       )
                )
            , input [ value question.label, onInput (Relabel question.id) ] []
            ]
        , switch_ "Show" (not question.hidden) (Show question.id)
        , button [ type_ "button", class "btn", attribute "aria-label" ("Move up " ++ question.label), onClick (Move question.id -1) ] [ text "↑" ]
        , button [ type_ "button", class "btn", attribute "aria-label" ("Move down " ++ question.label), onClick (Move question.id 1) ] [ text "↓" ]
        , if question.builtin then
            text ""

          else
            button [ type_ "button", class "btn", attribute "aria-label" ("Delete " ++ question.label), onClick (Delete question.id) ] [ text "🗑️" ]
        ]


switch_ : String -> Bool -> (Bool -> msg) -> Html msg
switch_ name on tagger =
    label [ class "switch" ]
        [ input [ type_ "checkbox", attribute "role" "switch", checked on, onCheck tagger ] []
        , text name
        ]


pressed : Bool -> Html.Attribute msg
pressed on =
    attribute "aria-pressed"
        (if on then
            "true"

         else
            "false"
        )


current : Model -> List EditorQuestion
current model =
    if model.kind == "evening" then
        model.evening

    else
        model.morning


put : String -> List EditorQuestion -> Model -> Model
put kind list model =
    if kind == "evening" then
        { model | evening = list }

    else
        { model | morning = list }


mapQuestion : String -> String -> (EditorQuestion -> EditorQuestion) -> Model -> Model
mapQuestion kind questionId change model =
    put kind (List.map (\q -> if q.id == questionId then change q else q) (if kind == "evening" then model.evening else model.morning)) model


filterQuestion : String -> (EditorQuestion -> Bool) -> Model -> Model
filterQuestion kind keep model =
    put kind (List.filter keep (if kind == "evening" then model.evening else model.morning)) model


renameSection : String -> String -> String -> Model -> Model
renameSection kind from to model =
    put kind
        (List.map
            (\q ->
                if q.section == from then
                    { q | section = to }

                else
                    q
            )
            (if kind == "evening" then model.evening else model.morning)
        )
        model


moveQuestion : String -> String -> Int -> Model -> Model
moveQuestion kind questionId dir model =
    let
        list =
            if kind == "evening" then
                model.evening

            else
                model.morning

        indexes =
            List.indexedMap Tuple.pair list

        found =
            List.filter (\( _, q ) -> q.id == questionId) indexes |> List.head
    in
    case found of
        Nothing ->
            model

        Just ( i, question ) ->
            let
                j =
                    walk list i dir question.section
            in
            if j < 0 || j >= List.length list then
                model

            else
                put kind (swap i j list) model


walk : List EditorQuestion -> Int -> Int -> String -> Int
walk list i dir section =
    let
        j =
            i + dir
    in
    case List.drop j list |> List.head of
        Nothing ->
            -1

        Just q ->
            if q.section == section then
                j

            else
                walk list j dir section


swap : Int -> Int -> List a -> List a
swap i j list =
    List.indexedMap
        (\index item ->
            if index == i then
                List.drop j list |> List.head |> Maybe.withDefault item

            else if index == j then
                List.drop i list |> List.head |> Maybe.withDefault item

            else
                item
        )
        list


sections : List EditorQuestion -> List ( String, List EditorQuestion )
sections =
    List.foldl insert []


insert : EditorQuestion -> List ( String, List EditorQuestion ) -> List ( String, List EditorQuestion )
insert question acc =
    if List.any (\( title, _ ) -> title == question.section) acc then
        List.map
            (\( title, questions ) ->
                if title == question.section then
                    ( title, questions ++ [ question ] )

                else
                    ( title, questions )
            )
            acc

    else
        acc ++ [ ( question.section, [ question ] ) ]


mapInvite : String -> (InviteItem -> InviteItem) -> Model -> Model
mapInvite inviteId change model =
    { model | items = List.map (\item -> if item.id == inviteId then change item else item) model.items }


toggle : Int -> List Int -> List Int
toggle day days_ =
    if List.member day days_ then
        List.filter (\d -> d /= day) days_

    else
        List.sort (day :: days_)


validTime : String -> Bool
validTime value =
    case String.split ":" value of
        [ hh, mm ] ->
            case ( String.toInt hh, String.toInt mm ) of
                ( Just h, Just m ) ->
                    String.length hh == 2 && String.length mm == 2 && h >= 0 && h <= 23 && m >= 0 && m <= 59

                _ ->
                    False

        _ ->
            False


encodeQuestions : Model -> Encode.Value
encodeQuestions model =
    Intent.tag "saveQuestionnaire"
        [ ( "morning", Encode.list encodeQuestion model.morning )
        , ( "evening", Encode.list encodeQuestion model.evening )
        ]


encodeQuestion : EditorQuestion -> Encode.Value
encodeQuestion question =
    Encode.object
        [ ( "id", Encode.string question.id )
        , ( "section", Encode.string question.section )
        , ( "label", Encode.string question.label )
        , ( "type", Encode.string question.kind )
        , ( "min", maybeFloat question.min )
        , ( "max", maybeFloat question.max )
        , ( "step", maybeFloat question.step )
        , ( "placeholder", Encode.string question.placeholder )
        , ( "builtin", Encode.bool question.builtin )
        , ( "hidden", Encode.bool question.hidden )
        ]


encodeInvites : Model -> Encode.Value
encodeInvites model =
    Intent.tag "saveInvitations"
        [ ( "enabled", Encode.bool model.enabled )
        , ( "items", Encode.list encodeInvite model.items )
        ]


encodeInvite : InviteItem -> Encode.Value
encodeInvite item =
    Encode.object
        [ ( "id", Encode.string item.id )
        , ( "time", Encode.string item.time )
        , ( "days", Encode.list Encode.int item.days )
        , ( "message", Encode.string item.message )
        , ( "enabled", Encode.bool item.enabled )
        , ( "notify", Encode.bool item.notify )
        ]


maybeFloat : Maybe Float -> Encode.Value
maybeFloat num =
    case num of
        Just value ->
            Encode.float value

        Nothing ->
            Encode.null


onBlur : msg -> Html.Attribute msg
onBlur msg =
    on "blur" (Decode.succeed msg)
